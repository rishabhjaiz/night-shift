<img src="apps/dashboard/public/logo.svg" width="72" alt="An owl with a hard hat">

# Nocturnal Workers

A night shift for technical debt. You choose which SonarQube issues matter, and a team of agents fixes them while you sleep. In the morning, Slack tells you what happened.

## How it works

1. **SonarQube** gives the issues that match your filters. A job is a batch: one rule, in up to 5 files, with at most 10 issues. One pull request fixes the batch, and a rule is finished before the next one starts.
2. The **Planner** picks the next job and writes a brief. It may leave a false alarm alone, and says why.
3. **Tirion** changes the code in its own copy. Its reasoning is saved.
4. **Checks** without AI: size, protected files, and your tests and lint in Docker.
5. The **Reviewer** compares the change with the brief.
6. The **Skeptic** tries to prove the change wrong.
7. A **draft pull request** waits for CI and SonarQube's quality gate.
8. If you allow it, the pull request is **merged**. Then SonarQube has to confirm that the issues are closed on `main`.
9. The next job starts, until no issues are left, the time is up or a limit is reached. The **Reporter** then writes the words of the morning report.

If any check says no, Tirion gets the reason and tries again, 2 more times by default. A batch that still fails is split, and each file is tried alone. A single file that still fails is marked **Needs you**. The Planner, Reviewer, Skeptic and Reporter are Omega agents. Plain code decides the order, the limits and what counts as passed.

Two rules are risky, because the tests can miss a wrong fix: `S2871` (sorting) and `S9383` (promises). They come last, one file at a time, and the crew never merges them. You do.

The full design is in [SPEC.md](SPEC.md).

## Set it up

You need Node 24.8 or newer, git, Docker, the GitHub CLI (`gh`), Tirion with its own sign-in, a SonarQube Cloud token and an Anthropic API key. The repo to fix needs GitHub Actions and the SonarQube Cloud app.

```bash
npm ci --ignore-scripts
npm run build
cp .env.example .env
cp tonight.example.yml tonight.yml
```

`npm run build` builds the dashboard. Put your keys in `.env`, and your repo, filters and limits in `tonight.yml`. GitHub uses your `gh` login, or `GITHUB_TOKEN` if you set it.

For Slack, create an app with the bot permission `chat:write`, invite it to your channel, put its token in `.env` and the channel ID in `tonight.yml`. For the app's picture, use [`assets/slack-icon.png`](assets/slack-icon.png).

Slack gets two messages per night: one when the crew starts, and the full status report when it is done, as a reply in the thread of the first.

To use `/crew` in Slack, open your app on [api.slack.com/apps](https://api.slack.com/apps):

1. **Socket Mode**: switch it on and create a token with `connections:write`. Put it in `.env` as `SLACK_APP_TOKEN`.
2. **Slash Commands**: create `/crew`.
3. **Install App**: install it again.

## Use it

| Command | What it does |
|---|---|
| `npm run crew -- --preview` | Shows the matching issues and jobs. Changes nothing |
| `npm run crew -- --one` | Fixes one job on this computer. Pushes nothing |
| `npm run slack:test` | Sends the report of the last night as a test message |
| `npm run slack:bot` | Answers `/crew` commands in Slack, until you stop it |
| `npm run crew` | **The night.** Opens pull requests, and merges them if `merge: when_green` is set |
| `npm run crew -- --resume` | Goes on after a crash or a stop, from the last finished step |
| `npm run dashboard` | Shows the open SonarQube issues, your saved runs and the morning briefs in your browser |
| `npm run runs:add` | Checks finished nights for keys and private paths, and stages them for a git commit |

The dashboard has four pages: **Dashboard** shows the last night and the open issues at a glance, **Issues** groups what SonarQube finds by rule and says how the crew's last try went, **Runs** shows each night step by step, and **Morning brief** sums a night up. Issues and runs also work while a night is running.

While the crew works, its dashboard is on `http://127.0.0.1:4310`. With a `screenshots` section in `tonight.yml`, a picture of it is saved at a fixed interval, if Chrome is installed.

With `npm run slack:bot` open in a second terminal, these work in your Slack channel:

| In Slack | What it does |
|---|---|
| `/crew status` | How the night is going, or how the last one went |
| `/crew settings` | Shows `tonight.yml` |
| `/crew set severity BLOCKER, HIGH` | Changes one setting for the next night, and tells the channel who did it |
| `/crew issues` | What the crew would work on with these settings |

Everything lands in `runs/<time>/`:

| File | What it is |
|---|---|
| `report.md` | The morning report |
| `night-shift.log` | What happened, one line per step |
| `events.jsonl` | The same as data |
| `jobs/<job>/try-1/change.diff` | The change |
| `jobs/<job>/try-1/decision.json` | Tirion's short note: what, why, what else it considered |
| `jobs/<job>/try-1/reasoning.md` | How Tirion got there: its thinking, commands and edits |
| `traces.json` | The trace of the Omega agents |
| `state.json` | Where the night is, for `--resume` |

`runs/` is ignored by git. `npm run runs:add` adds the log, report, changes, reasoning, traces and screenshots of finished nights, and leaves out the copies of the target's code. If one file has a key in it, nothing is added. Screenshots are not checked. Then commit and push as usual, and anyone who has the repo can look at those nights with `npm run dashboard`.

## How it stays safe

- A pull request may only change the files of its batch, at most 100 lines.
- Without `merge: when_green`, nothing is merged. With it, only after CI and SonarQube passed on exactly that commit.
- If `main` breaks after a merge, the crew stops merging for the night.
- Tirion works in a separate copy without a remote, and gets no keys and no GitHub login.
- The target's own code runs only in Docker, without network after the install.
- Changes to tests, settings, lock files and GitHub workflows are refused, and so are comments that switch a rule off.
- The limits on time, Omega dollars and Tirion runs are saved before each call, so a crash can't reset them.
- Slack can only change filters, merging, limits and how often pictures are taken, and only from the channel in `tonight.yml`. The target repo and its commands can only be changed in the file. Everyone in that channel can use `/crew`.
- Known keys, token shapes and your home folder path are removed from the log, reasoning, traces, Slack messages and pull requests.

## How the code is built

```text
apps/crew/           the night crew, a Node program without a build step
apps/dashboard/      the dashboard, a Vite + React + TypeScript app
packages/contract/   the types of the data between the two
```

The crew only writes files. The dashboard only reads them, through a small server that the crew starts. The server also asks SonarQube for the open issues, at most once a minute, so your token never reaches the browser. So a problem in the dashboard can't stop a night, and it can show a night that ended long ago.

Inside `apps/crew/src`, every folder is a layer and only uses the layers below it. A test checks that.

| Layer | What is in it |
|---|---|
| `cli` | The commands, your keys, and putting everything together |
| `night` | The loop of the night, the steps of one job, merging and what to do in an outage |
| `dashboard` | Reads saved runs, keeps the list of open issues, serves the dashboard and takes pictures of it |
| `agents` | The Omega agents with their prompts, and the spending limit |
| `reporting` | The words for Slack, pull requests and the morning report |
| `integrations` | GitHub, SonarQube, Slack, Docker, git and Tirion |
| `storage` | The state, the log and other run files, written so that a crash can't break them |
| `config` | Reads and checks `tonight.yml` |
| `platform` | Starts programs, and removes secrets from text |
| `domain` | Issues, jobs, the night's state and the rules for a change. No files, no network |

## Development

```bash
npm run lint
npm run typecheck
npm test
npm run test:docker
npm run dashboard:dev
```

`dashboard:dev` shows changes to the dashboard at once. It needs `npm run dashboard` in a second terminal for the data.

The tests play whole nights against a fake GitHub, SonarQube and Slack, and kill the crew in the middle of an edit.

## AI tools used

- An **AI coding assistant** wrote the spec, the code and the tests.
- **Tirion** is the worker that changes the code of the repo being fixed.
- **Sonnet 5.6** (Planner, Skeptic) and **Haiku 5.5** (Reviewer, Reporter) run through Omega.

## Licence

[MIT](LICENSE)
