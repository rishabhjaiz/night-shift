import { setTimeout as sleep } from "node:timers/promises";

export interface PullRequest {
  number: number;
  url: string;
  nodeId: string;
  sha: string;
  draft: boolean;
  merged: boolean;
  mergeSha: string | null;
}

export interface NewFile {
  path: string;
  mode: string;
  content: Buffer;
}

export interface Checks {
  total: number;
  pending: number;
  failed: { name: string; jobId: number | null }[];
}

export class GitHubError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface RawPr {
  number: number;
  html_url: string;
  node_id: string;
  draft: boolean;
  merged_at: string | null;
  merge_commit_sha: string | null;
  head: { sha: string };
}

const toPr = (raw: RawPr): PullRequest => ({
  number: raw.number,
  url: raw.html_url,
  nodeId: raw.node_id,
  sha: raw.head.sha,
  draft: raw.draft,
  merged: raw.merged_at !== null,
  mergeSha: raw.merged_at === null ? null : raw.merge_commit_sha,
});

/** Only ever talks about the one repo in the settings. There is no way to name another. */
export interface OpenPr {
  number: number;
  title: string;
  url: string;
  branch: string;
  body: string;
}

export class GitHub {
  readonly repo: string;
  private readonly token: string;
  private readonly baseUrl: string;
  private readonly retryMs: number;

  constructor(token: string, repo: string, options: { baseUrl?: string; retryMs?: number } = {}) {
    this.token = token;
    this.repo = repo;
    this.baseUrl = options.baseUrl ?? "https://api.github.com";
    this.retryMs = options.retryMs ?? 3000;
  }

  private async call(method: string, path: string, body?: unknown): Promise<Response> {
    let problem = "";
    let status = 0;
    // Anything but a read may have worked although the answer got lost, so only reads are repeated.
    const tries = method === "GET" ? 3 : 1;
    for (let attempt = 1; attempt <= tries; attempt++) {
      if (attempt > 1) await sleep(this.retryMs * (attempt - 1));
      try {
        const response = await fetch(`${this.baseUrl}${path}`, {
          method,
          headers: {
            authorization: `Bearer ${this.token}`,
            accept: "application/vnd.github+json",
            "user-agent": "nocturnal-workers",
            "x-github-api-version": "2022-11-28",
          },
          signal: AbortSignal.timeout(30_000),
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        if (response.ok) return response;
        status = response.status;
        const answer = (await response.json().catch(() => ({}))) as { message?: string };
        problem = `answered ${status}: ${answer.message ?? ""}`;
        const limited = status === 429 || (status === 403 && /rate limit/i.test(problem));
        if (status < 500 && !limited) break;
      } catch {
        problem = "could not be reached";
      }
    }
    throw new GitHubError(`GitHub ${problem} (${method} ${path.split("?")[0]})`, status);
  }

  private async json<T>(method: string, path: string, body?: unknown): Promise<T> {
    return (await (await this.call(method, `/repos/${this.repo}${path}`, body)).json()) as T;
  }

  async info(): Promise<{ defaultBranch: string; canPush: boolean }> {
    const raw = await this.json<{ default_branch: string; permissions?: { push?: boolean } }>(
      "GET",
      "",
    );
    return { defaultBranch: raw.default_branch, canPush: raw.permissions?.push === true };
  }

  /** Makes a commit out of exactly these files. No git push, and so no hooks and no local login. */
  async commit(parent: string, files: NewFile[], message: string): Promise<string> {
    const base = await this.json<{ tree: { sha: string } }>("GET", `/git/commits/${parent}`);
    const tree = await Promise.all(
      files.map(async ({ path, mode, content }) => {
        const body = { content: content.toString("base64"), encoding: "base64" };
        const blob = await this.json<{ sha: string }>("POST", "/git/blobs", body);
        return { path, mode, type: "blob", sha: blob.sha };
      }),
    );
    const newTree = await this.json<{ sha: string }>("POST", "/git/trees", {
      base_tree: base.tree.sha,
      tree,
    });
    const commit = { message, tree: newTree.sha, parents: [parent] };
    return (await this.json<{ sha: string }>("POST", "/git/commits", commit)).sha;
  }

  async setBranch(name: string, sha: string): Promise<void> {
    try {
      await this.json("PATCH", `/git/refs/heads/${name}`, { sha, force: true });
    } catch (error) {
      const missing = error instanceof GitHubError && [404, 422].includes(error.status);
      if (!missing) throw error;
      await this.json("POST", "/git/refs", { ref: `refs/heads/${name}`, sha });
    }
  }

  /** The newest pull request from this branch that is open or merged. */
  async findPr(branch: string): Promise<PullRequest | null> {
    const owner = this.repo.split("/")[0];
    const query = new URLSearchParams({ head: `${owner}:${branch}`, state: "all" });
    const all = await this.json<(RawPr & { state: string })[]>("GET", `/pulls?${query}`);
    const found = all.find((pr) => pr.state === "open" || pr.merged_at !== null);
    return found ? toPr(found) : null;
  }

  /** All open pull requests, so that a second night doesn't repeat the first. */
  async openPrs(): Promise<OpenPr[]> {
    const open = await this.json<
      { number: number; title: string; body: string | null; head: { ref: string } }[]
    >("GET", "/pulls?state=open&per_page=100");
    return open.map(({ number, title, body, head }) => ({
      number,
      title,
      url: `https://github.com/${this.repo}/pull/${number}`,
      branch: head.ref,
      body: body ?? "",
    }));
  }

  /** The branch stays, so nothing is lost. */
  async closePr(number: number): Promise<void> {
    await this.json("PATCH", `/pulls/${number}`, { state: "closed" });
  }

  async openDraft(pr: {
    branch: string;
    base: string;
    title: string;
    body: string;
  }): Promise<PullRequest> {
    const { branch: head, ...rest } = pr;
    return toPr(await this.json<RawPr>("POST", "/pulls", { head, ...rest, draft: true }));
  }

  async updateBody(number: number, body: string): Promise<void> {
    await this.json("PATCH", `/pulls/${number}`, { body });
  }

  async pr(number: number): Promise<PullRequest> {
    return toPr(await this.json<RawPr>("GET", `/pulls/${number}`));
  }

  /** SonarQube's own check is left out, because the gate is read from SonarQube itself. */
  async checks(sha: string): Promise<Checks> {
    const { check_runs } = await this.json<{
      check_runs: {
        id: number;
        name: string;
        status: string;
        conclusion: string | null;
        app: { slug: string } | null;
      }[];
    }>("GET", `/commits/${sha}/check-runs?per_page=100`);
    const runs = check_runs.filter((run) => !/sonar/i.test(run.app?.slug ?? ""));
    const fine = ["success", "neutral", "skipped"];
    return {
      total: runs.length,
      pending: runs.filter((run) => run.status !== "completed").length,
      failed: runs
        .filter((run) => run.status === "completed" && !fine.includes(run.conclusion ?? ""))
        .map((run) => ({
          name: run.name,
          jobId: run.app?.slug === "github-actions" ? run.id : null,
        })),
    };
  }

  /** The end of a failed job's log. Nice to have, so a problem here is no problem. */
  async logTail(jobId: number, length: number): Promise<string> {
    try {
      const response = await this.call("GET", `/repos/${this.repo}/actions/jobs/${jobId}/logs`);
      return (await response.text()).trimEnd().slice(-length);
    } catch {
      return "";
    }
  }

  /** Merges only if the branch still is at `sha`, the commit that was checked. */
  async merge(pr: PullRequest, sha: string): Promise<string> {
    if (pr.draft) {
      const query =
        "mutation($id: ID!) { markPullRequestReadyForReview(input: {pullRequestId: $id}) { clientMutationId } }";
      const response = await this.call("POST", "/graphql", { query, variables: { id: pr.nodeId } });
      const { errors } = (await response.json()) as { errors?: { message: string }[] };
      if (errors?.length) throw new GitHubError(`GitHub said: ${errors[0]?.message}`, 422);
    }
    const body = { sha, merge_method: "squash" };
    return (await this.json<{ sha: string }>("PUT", `/pulls/${pr.number}/merge`, body)).sha;
  }

  /** Whether `commit` is part of the history that ends at `head`. */
  async contains(head: string, commit: string): Promise<boolean> {
    if (head === commit) return true;
    const { status } = await this.json<{ status: string }>("GET", `/compare/${commit}...${head}`);
    return status === "ahead" || status === "identical";
  }
}
