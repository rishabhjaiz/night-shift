import { setTimeout as sleep } from "node:timers/promises";
import { type Config, SEVERITIES, type Severity } from "./config.ts";

export interface Issue {
  key: string;
  rule: string;
  path: string;
  line: number | null;
  message: string;
  severity: Severity;
}

export interface IssueList {
  issues: Issue[];
  /** What SonarQube says matches. Higher than issues.length when its limit cut the list. */
  total: number;
}

export interface Rule {
  name: string;
  text: string;
}

export class SonarError extends Error {}

const PAGE_SIZE = 500;
/** SonarQube refuses to page past this many results. */
const MAX_RESULTS = 10_000;

interface RawIssue {
  key: string;
  rule: string;
  component: string;
  line?: number;
  message?: string;
  impacts?: { severity: string }[];
}

const REASONS: Record<number, string> = {
  401: "SonarQube refused the token. Check SONAR_TOKEN in .env",
  403: "The SonarQube token has no access to this project",
  404: "SonarQube can't find this project. Check target.sonar_project",
};

export class SonarClient {
  private readonly token: string;
  private readonly baseUrl: string;
  private readonly retryMs: number;

  constructor(token: string, options: { baseUrl?: string; retryMs?: number } = {}) {
    this.token = token;
    this.baseUrl = options.baseUrl ?? "https://sonarcloud.io";
    this.retryMs = options.retryMs ?? 2000;
  }

  async get(path: string, params: Record<string, string>): Promise<unknown> {
    const url = `${this.baseUrl}/${path}?${new URLSearchParams(params)}`;
    let problem = "";
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) await sleep(this.retryMs * (attempt - 1));
      try {
        const response = await fetch(url, {
          headers: { authorization: `Bearer ${this.token}` },
          signal: AbortSignal.timeout(30_000),
          redirect: "error",
        });
        if (response.ok) return await response.json();
        problem = `answered ${response.status}`;
        if (response.status !== 429 && response.status < 500) {
          throw new SonarError(REASONS[response.status] ?? `SonarQube ${problem} for ${path}`);
        }
      } catch (error) {
        if (error instanceof SonarError) throw error;
        problem = "could not be reached or gave an unreadable answer";
      }
    }
    throw new SonarError(`SonarQube ${problem} for ${path}, after 3 tries`);
  }

  async openIssues(config: Config): Promise<IssueList> {
    const params = issueFilters(config);
    const issues = new Map<string, Issue>();
    let total = 0;
    for (let page = 1; (page - 1) * PAGE_SIZE < MAX_RESULTS; page++) {
      const answer = (await this.get("api/issues/search", {
        ...params,
        ps: String(PAGE_SIZE),
        p: String(page),
      })) as { total: unknown; issues: RawIssue[] };
      total = Number(answer.total);
      if (!Number.isSafeInteger(total)) {
        throw new SonarError("SonarQube gave an unreadable number of issues");
      }
      for (const raw of answer.issues) issues.set(raw.key, toIssue(raw));
      if (answer.issues.length === 0 || page * PAGE_SIZE >= total) break;
    }
    return { issues: [...issues.values()], total };
  }

  /** The gate of one pull request, and the commit it belongs to. Null while there is none. */
  async pullRequestGate(
    project: string,
    number: number,
  ): Promise<{ sha: string; status: string | null } | null> {
    const { pullRequests } = (await this.get("api/project_pull_requests/list", { project })) as {
      pullRequests: {
        key: string;
        commit?: { sha: string };
        status?: { qualityGateStatus?: string };
      }[];
    };
    const found = pullRequests.find((pr) => pr.key === String(number));
    if (!found?.commit) return null;
    return { sha: found.commit.sha, status: found.status?.qualityGateStatus ?? null };
  }

  async newIssues(project: string, number: number): Promise<Issue[]> {
    const params = { componentKeys: project, pullRequest: String(number), issueStatuses: "OPEN" };
    const answer = await this.get("api/issues/search", { ...params, ps: "20" });
    return (answer as { issues: RawIssue[] }).issues.map(toIssue);
  }

  async failedConditions(project: string, number: number): Promise<string[]> {
    const { projectStatus } = (await this.get("api/qualitygates/project_status", {
      projectKey: project,
      pullRequest: String(number),
    })) as {
      projectStatus: {
        conditions: {
          status: string;
          metricKey: string;
          actualValue?: string;
          errorThreshold?: string;
        }[];
      };
    };
    const failed = projectStatus.conditions
      .filter((condition) => condition.status === "ERROR")
      .map(
        (c) => `${c.metricKey} is ${c.actualValue ?? "?"}, the limit is ${c.errorThreshold ?? "?"}`,
      );
    return [`SonarQube's quality gate failed. ${failed.join(". ")}`.trim()];
  }

  /** What SonarQube knows about main. The gate is null until it was calculated. */
  async mainState(project: string): Promise<{ sha: string | null; gate: string | null }> {
    const { branches } = (await this.get("api/project_branches/list", { project })) as {
      branches: {
        isMain: boolean;
        commit?: { sha: string };
        status?: { qualityGateStatus?: string };
      }[];
    };
    const main = branches.find((branch) => branch.isMain);
    return { sha: main?.commit?.sha ?? null, gate: main?.status?.qualityGateStatus ?? null };
  }

  async openCount(project: string): Promise<number> {
    const params = { componentKeys: project, issueStatuses: "OPEN", ps: "1" };
    return ((await this.get("api/issues/search", params)) as { total: number }).total;
  }

  /** Which of these issues SonarQube has not closed. An issue it doesn't return counts as open. */
  async notClosed(project: string, keys: string[]): Promise<string[]> {
    const params = { componentKeys: project, issues: keys.join(","), ps: "100" };
    const { issues } = (await this.get("api/issues/search", params)) as {
      issues: { key: string; status: string }[];
    };
    const closed = new Set(issues.filter((i) => i.status === "CLOSED").map((i) => i.key));
    return keys.filter((key) => !closed.has(key));
  }

  async rules(project: string, keys: string[]): Promise<Map<string, Rule>> {
    const { component } = (await this.get("api/components/show", { component: project })) as {
      component: { organization: string };
    };
    const rules = new Map<string, Rule>();
    for (const key of new Set(keys)) {
      const params = { key, organization: component.organization };
      const { rule } = (await this.get("api/rules/show", params)) as {
        rule: { name: string; htmlDesc?: string };
      };
      rules.set(key, { name: rule.name, text: htmlToText(rule.htmlDesc ?? "") });
    }
    return rules;
  }
}

/** The settings go to SonarQube unchanged, so the result matches its own Issues page. */
export function issueFilters(config: Config): Record<string, string> {
  const params: Record<string, string> = {
    componentKeys: config.target.sonarProject,
    issueStatuses: "OPEN",
    s: "FILE_LINE",
  };
  const filters = {
    impactSoftwareQualities: config.issues.softwareQuality,
    impactSeverities: config.issues.severity,
    rules: config.issues.rules,
    tags: config.issues.tags,
    languages: config.issues.languages,
  };
  for (const [name, values] of Object.entries(filters)) {
    if (values.length > 0) params[name] = values.join(",");
  }
  return params;
}

function toIssue(raw: RawIssue): Issue {
  const found = (raw.impacts ?? []).map((impact) => impact.severity);
  return {
    key: raw.key,
    rule: raw.rule,
    path: raw.component.slice(raw.component.indexOf(":") + 1),
    line: raw.line ?? null,
    message: raw.message ?? "",
    severity: SEVERITIES.find((severity) => found.includes(severity)) ?? "INFO",
  };
}

const ENTITIES: Record<string, string> = {
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
  amp: "&",
};

export function htmlToText(html: string): string {
  return html
    .replaceAll(/<[^<>]*>/g, "")
    .replaceAll(/&(lt|gt|quot|#39|nbsp|amp);/g, (_all, name: string) => ENTITIES[name] ?? "")
    .replaceAll(/\n\s*\n\s*/g, "\n\n")
    .trim();
}
