<img src="apps/dashboard/public/logo.svg" width="72" alt="An owl with a hard hat">

# Nocturnal Workers

[![CI](https://github.com/rishabhjaiz/night-shift/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rishabhjaiz/night-shift/actions/workflows/ci.yml)
[![Quality gate](https://sonarcloud.io/api/project_badges/measure?project=rishabhjaiz_night-shift&metric=alert_status)](https://sonarcloud.io/project/overview?id=rishabhjaiz_night-shift)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-555)](LICENSE)

**A night shift for technical debt, run from Slack.** You choose which [SonarQube](https://sonarcloud.io) issues matter. While you sleep, [Tirion](https://github.com/tirioncode/tirion) fixes them, and a team of [Omega](https://github.com/future-agi/omega) agents plans and checks the work. In the morning, the report is in your channel and the pull requests are on GitHub.

**[Open the dashboard](https://rishabhjaiz.github.io/night-shift/)** · **[Read a night as a newspaper](https://rishabhjaiz.github.io/night-shift/#paper/2026-12-22T23-58-49-595Z/1)** · **[See the pull requests](https://github.com/rishabhjaiz/ghostfolio/pulls?q=is%3Apr)**

![Time lapse of the dashboard during a 7-hour night, while the number of fixed issues goes from 0 to 25](assets/night-timelapse.gif)

*Seven hours in 15 seconds: the dashboard during [a real night](#a-real-night), one picture every 5 minutes.*

## Why you can leave it alone

- **[You steer it from Slack.](#run-it-from-slack)** Ask how the night is going, see what is next and change the rules for the next night, in the channel where your team already talks.
- **[You can pull the plug.](#pull-the-plug)** Kill the crew at any step and start it again. It goes on where it was, without a second pull request or merge.
- **[It has done a real night.](#a-real-night)** Seven hours alone on a real codebase: 25 issues fixed and confirmed by SonarQube, and 74 more waiting in pull requests for a person. When a merge turned the quality gate red, it stopped merging by itself.

**Contents:** [Quick start](#quick-start) · [Slack](#run-it-from-slack) · [Pull the plug](#pull-the-plug) · [A real night](#a-real-night) · [How it works](#how-it-works) · [Safety](#how-it-stays-safe) · [Dashboard](#dashboard) · [Set it up](#set-it-up) · [All commands](#all-commands) · [Code](#how-the-code-is-built) · [Links](#links)

## Quick start

**Just looking?** This needs only [Node](https://nodejs.org) 24.8 or newer and git. No keys, no accounts, no Docker:

```bash
git clone https://github.com/rishabhjaiz/night-shift.git
cd night-shift
npm ci --ignore-scripts
npm run plug-test
```

**For your own repo**, [set it up](#set-it-up) once. Then these are all you need:

| Command | What it does |
|---|---|
| `npm run preview` | Shows what the crew would work on. Changes nothing |
| `npm run try` | Fixes one batch on this computer. Pushes nothing |
| **`npm start`** | **The whole night:** the crew, the dashboard, the Slack messages and the `/crew` commands |
| `npm run start:no-slack` | The same night without Slack |
| `npm run resume` | Goes on after a crash or a stop |

`npm start` leaves out the parts of Slack that you haven't set up.

## Run it from Slack

A team already lives in Slack, so the crew does too. Nobody needs access to the computer it runs on to follow a night or to change what it works on next.

<img src="assets/slack-report.png" width="720" alt="Slack thread: the night shift started with 124 issues in 44 batches, and finished with 25 issues fixed, 21 pull requests ready to merge and a failed quality gate">

*The night of 23 December. The report comes as a reply, so a night takes up one line in the channel.*

| Type in Slack | What happens |
|---|---|
| `/crew status` | What the crew is doing now and how much time is left, or how the last night went |
| `/crew prs` | The crew's open pull requests, with links |
| `/crew stop` | The crew finishes its batch, sends the report and stops |
| `/crew issues` | What the next night would work on. Issues with a pull request, and those the last night left alone, are left out |
| `/crew settings` | What the crew may do, and its limits |
| `/crew set stop_after` | Shows one setting, with an example of how to change it |
| `/crew set severity BLOCKER, HIGH` | Work only on the worst issues |
| `/crew set merge never` | Only open pull requests, merge nothing |
| `/crew set stop_after 2h` | Make the next night shorter |

A change is posted for the whole channel to see:

> ⚙️ **@you** changed `severity` from `BLOCKER, HIGH, MEDIUM` to `BLOCKER, HIGH`
>
> It counts from the next night on · The night that is running keeps its own settings

**Built to be safe in a shared channel:**

- It listens only in the channel you chose. Everyone in that channel can use it.
- Slack can change filters, merging and limits. It can't change the target repo or the commands that run on your computer, and it can't start a night. It can stop one, and the whole channel sees who asked.
- A wrong value is refused, and the settings stay as they were.
- Your computer opens the connection to Slack, so it needs no public address.
- If Slack is down, the night goes on and the messages are sent later.

[Set up Slack](#slack-optional) takes a bot token and a slash command.

## Pull the plug

**Kill the crew at any moment of a job, start it again, and it goes on where it was.** Don't believe us, try it. It needs no keys, accounts or Docker:

```bash
npm run plug-test
```

It kills the crew at nine places and compares each night with one that nobody touched. GitHub, SonarQube, Slack, Tirion and the models are pretended there, so the test can count every request.

| Plug pulled while | Started again | End of the night |
|---|---|---|
| The Planner is choosing a job | planner | ✅ same result |
| Tirion is in the middle of an edit | tirion | ✅ same result |
| The tests are running | checks | ✅ same result |
| The Reviewer is reading the change | reviewer | ✅ same result |
| The Skeptic is attacking the change | skeptic | ✅ same result |
| GitHub just opened the pull request | nothing | ✅ same result |
| The crew waits for CI and SonarQube | nothing | ✅ same result |
| GitHub just merged the pull request | nothing | ✅ same result |
| The Reporter is writing the report | reporter | ✅ same result |

**9 of 9, with no second pull request, merge or Slack message.** The rows with "nothing" are the hard ones: GitHub had done its part, but the crew died before it heard the answer.

**And with the real tools:** we killed it [six times during one real job](docs/pull-the-plug.md#result-with-the-real-tools). It was back at work 3 to 4 seconds after each restart, and the job ended as [one pull request](https://github.com/rishabhjaiz/ghostfolio/pull/35).

[The guide](docs/pull-the-plug.md) shows how to do it with your own repo or by hand, and why it works.

## A real night

On 23 December 2026 the crew worked alone on the ghostfolio fork, from 05:37 to 12:40, until its time was up.

| Result | Issues | Batches |
|---|---|---|
| Fixed, merged and confirmed by SonarQube | 25 | 8 |
| Pull request ready for a person to merge | 74 | 21 |
| Left for a person, with the reason | 11 | 9 |

- Open issues in SonarQube fell from 172 to 147.
- Tirion made 30 tries. The Reviewer refused one, and [the second try](https://github.com/rishabhjaiz/ghostfolio/pull/20) passed.
- The Omega agents cost $1.29.
- **The crew stopped its own merging.** After [pull request 13](https://github.com/rishabhjaiz/ghostfolio/pull/13), the quality gate on the fork's `main` failed: the edited lines sit in test files that look alike, so SonarQube counted them as duplicated code. From then on the crew only opened pull requests. Today it would not merge that one: it now [adds up copied lines first](#how-it-stays-safe).

See for yourself: [log](runs/2026-12-22T23-58-49-595Z/night-shift.log) · [morning report](runs/2026-12-22T23-58-49-595Z/report.md) · [agent traces](runs/2026-12-22T23-58-49-595Z/traces.json) · [a picture every 5 minutes](runs/2026-12-22T23-58-49-595Z/screenshots) · [one of Tirion's fixes, with its reasoning](runs/2026-12-22T23-58-49-595Z/jobs/s5256-3a8839e5/try-1)

Shorter trial nights: [67 minutes](runs/2026-12-22T20-45-07-540Z/report.md) and [38 minutes](runs/2026-12-22T22-58-26-982Z/report.md).

## How it works

![From SonarQube's issues to jobs, through the Omega workflow with Tirion, to the runs folder, Slack and the dashboard](assets/architecture.svg)

Each job is one run of an [Omega workflow](apps/crew/src/night/workflow.ts). Omega decides which step is next and saves a checkpoint after each one, so `npm run resume` goes on from the last finished step. Tirion is the only one that changes code.

1. **SonarQube** gives the issues that match your filters. A job is a batch: one rule, in up to 5 files, with at most 10 issues. One pull request fixes the batch, and a rule is finished before the next one starts.
2. The **Planner** picks the next job and writes a brief. It may leave a false alarm alone, and says why.
3. **Tirion** changes the code in its own copy. Its reasoning is saved.
4. **Checks** without AI: size, protected files, and your tests and lint in Docker.
5. The **Reviewer** compares the change with the brief.
6. The **Skeptic** tries to prove the change wrong.
7. A **draft pull request** waits for CI and SonarQube's quality gate.
8. If you allow it, the pull request is **merged**. Then SonarQube has to confirm that the issues are closed on `main`.
9. The next job starts, until no issues are left, the time is up or a limit is reached. The **Reporter** then writes the words of the morning report.

If any check says no, Tirion gets the reason and tries again, 2 more times by default. A batch that still fails is split, and each file is tried alone. A single file that still fails is marked **Needs you**. What the Planner left alone in an earlier night on your computer is **remembered**: it is not asked again until the code around the issue changes. The Planner, Reviewer, Skeptic and Reporter are Omega agents. Plain code decides the order, the limits and what counts as passed.

Two rules are risky, because the tests can miss a wrong fix: `S2871` (sorting) and `S9383` (promises). They come last, one file at a time, and the crew never merges them. You do.

## How it stays safe

- A pull request may only change the files of its batch, at most 100 lines.
- Without `merge: when_green`, nothing is merged. With it, only after CI and SonarQube passed on exactly that commit.
- SonarQube does not count copied lines in a small pull request, but it does on `main`. So the crew adds them up before it merges, and leaves a pull request open if `main` would go over the limit.
- If `main` breaks after a merge, the crew stops merging for the night.
- Tirion works in a separate copy without a remote, and gets no keys and no GitHub login.
- The target's own code runs only in Docker, without network after the install.
- Changes to settings, lock files and GitHub workflows are refused. So are comments that switch a rule off, and changes to a test unless the issue is in that test file.
- The limits on time, Omega dollars and Tirion runs are saved before each call, so a crash can't reset them.
- Slack can only stop a night, or change filters, merging, limits and how often pictures are taken, and only from the channel in `tonight.yml`. The target repo and its commands can only be changed in the file. Everyone in that channel can use `/crew`.
- Known keys, token shapes and your home folder path are removed from the log, reasoning, traces, Slack messages and pull requests.

## Dashboard

The dashboard has four pages: **Dashboard** shows the last night and the open issues at a glance, **Issues** groups what SonarQube finds by rule and says how the crew's last try went, **Runs** shows each night step by step, and **Morning brief** sums a night up as the front page of a newspaper. **Read the full paper** there opens the whole night as a newspaper on a desk: unfold it, then turn its pages with a click, the arrow keys or by pulling the edge. Issues and runs also work while a night is running.

While the crew works, its dashboard is on `http://127.0.0.1:4310`. With a `screenshots` section in `tonight.yml`, a picture of it is saved at a fixed interval, if Chrome is installed.

<details>
<summary><b>The copy on GitHub Pages</b></summary>

The [dashboard on GitHub Pages](https://rishabhjaiz.github.io/night-shift/) is a saved copy without a server. It has the nights that are in this repo, and SonarQube's open issues from the moment it was made. It does not update by itself: `npm run site` makes a new one in `dist/site`, and the branch `gh-pages` holds the files that are online. It is made on your computer, so your keys never go to GitHub.

</details>

## Set it up

You need:

- [Node](https://nodejs.org) 24.8 or newer, git and [Docker](https://docs.docker.com/get-started/get-docker/)
- the [GitHub CLI](https://cli.github.com) (`gh`), signed in
- [Tirion](https://www.tirioncode.com/docs/quickstart/), with its own sign-in
- a [SonarQube Cloud](https://sonarcloud.io) token and an Anthropic API key
- a repo to fix, with GitHub Actions and the SonarQube Cloud app

1. Install everything. This also makes `.env` and `tonight.yml`, if you don't have them yet:

   ```bash
   npm run setup
   ```

2. Put your keys in `.env`. GitHub uses your `gh` login, or `GITHUB_TOKEN` if you set it.
3. Put your repo, filters and limits in `tonight.yml`. [The example](tonight.example.yml) shows every setting.
4. Look at the plan with `npm run preview`, fix one batch with `npm run try`, and then `npm start`.

### Slack (optional)

**For the messages:** create an app on [api.slack.com/apps](https://api.slack.com/apps) with the bot permission `chat:write` and invite it to your channel. Put its token in `.env` as `SLACK_BOT_TOKEN`, and the channel ID in `tonight.yml`. Check it with `npm run slack:test`. For the app's picture, use [`assets/slack-icon.png`](assets/slack-icon.png).

**For the `/crew` commands**, in the same app:

1. **Socket Mode**: switch it on and create a token with `connections:write`. Put it in `.env` as `SLACK_APP_TOKEN`.
2. **Slash Commands**: create `/crew`.
3. **Install App**: install it again.

`npm start` answers `/crew` while the night runs. To have it during the day too, keep `npm run slack:bot` open.

## All commands

The ones for every day are in the [quick start](#quick-start). The others:

| Command | What it does |
|---|---|
| `npm run dashboard` | Shows open issues, saved nights and morning briefs in your browser |
| `npm run slack:bot` | Answers `/crew` without a night, until you stop it |
| `npm run slack:test` | Sends the report of the last night as a test message |
| `npm run plug-test` | Pulls the plug at nine places in pretended nights. Needs no keys |
| `npm run plug-test:real` | Pulls it five times during one real job on this computer. Pushes nothing |
| `npm run plug:check` | Says if a night is running, and at which step |
| `npm run plug:pull` | Kills the running night at once, like a power cut. Go on with `npm run resume` |
| `npm run runs:add` | Checks finished nights for keys and private paths, and stages them for a git commit |
| `npm run site` | Writes the dashboard as plain files to `dist/site`, for any web server |

<details>
<summary><b>What a night leaves behind</b></summary>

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
| `state.json` | Where the night is, for `npm run resume` |
| `plug-test.md` | Only after `npm run plug-test:real`: what happened at each kill |

`runs/` is ignored by git. `npm run runs:add` adds the log, report, changes, reasoning, traces and screenshots of finished nights, and leaves out the copies of the target's code. If one file has a key in it, nothing is added. Screenshots are not checked. Then commit and push as usual, and anyone who has the repo can look at those nights with `npm run dashboard`.

</details>

## How the code is built

```text
apps/crew/           the night crew, a Node program without a build step
apps/dashboard/      the dashboard, a Vite + React + TypeScript app
packages/contract/   the types of the data between the two
```

The crew only writes files. The dashboard only reads them, through a small server that the crew starts. The server also asks SonarQube for the open issues, at most once a minute, so your token never reaches the browser. So a problem in the dashboard can't stop a night, and it can show a night that ended long ago.

Inside `apps/crew/src`, every folder is a layer and only uses the layers below it. [A test](apps/crew/test/layers.test.ts) checks that.

| Layer | What is in it |
|---|---|
| [`cli`](apps/crew/src/cli) | The commands, your keys, and putting everything together |
| [`night`](apps/crew/src/night) | The loop of the night, the steps of one job, merging and what to do in an outage |
| [`dashboard`](apps/crew/src/dashboard) | Reads saved runs, keeps the list of open issues, serves the dashboard and takes pictures of it |
| [`agents`](apps/crew/src/agents) | The Omega agents with their prompts, and the spending limit |
| [`reporting`](apps/crew/src/reporting) | The words for Slack, pull requests and the morning report |
| [`integrations`](apps/crew/src/integrations) | GitHub, SonarQube, Slack, Docker, git and Tirion |
| [`storage`](apps/crew/src/storage) | The state, the log and other run files, written so that a crash can't break them |
| [`config`](apps/crew/src/config) | Reads and checks `tonight.yml` |
| [`platform`](apps/crew/src/platform) | Starts programs, and removes secrets from text |
| [`domain`](apps/crew/src/domain) | Issues, jobs, the night's state and the rules for a change. No files, no network |

### Development

```bash
npm run lint
npm run typecheck
npm test
npm run test:docker
npm run dashboard:dev
```

`dashboard:dev` shows changes to the dashboard at once. It needs `npm run dashboard` in a second terminal for the data.

The tests play whole nights against a fake GitHub, SonarQube and Slack, and [kill the crew in the middle of an edit](apps/crew/test/crash.test.ts).

## Links

| What | Where |
|---|---|
| The dashboard, with the saved nights | [rishabhjaiz.github.io/night-shift](https://rishabhjaiz.github.io/night-shift/) |
| The 7-hour night as a newspaper | [The Nocturnal Times](https://rishabhjaiz.github.io/night-shift/#paper/2026-12-22T23-58-49-595Z/1) |
| Quality gate of this project | [SonarQube Cloud: night-shift](https://sonarcloud.io/project/overview?id=rishabhjaiz_night-shift) |
| The repo the crew works on | [rishabhjaiz/ghostfolio](https://github.com/rishabhjaiz/ghostfolio), a fork of [ghostfolio/ghostfolio](https://github.com/ghostfolio/ghostfolio) |
| Its open issues | [SonarQube Cloud: ghostfolio](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&resolved=false) |
| Everything the crew opened there | [Pull requests](https://github.com/rishabhjaiz/ghostfolio/pulls?q=is%3Apr) |
| Logs of every night | [`runs/`](runs) |
| The full design | [SPEC.md](SPEC.md) |
| Built for | [Night Shift hackathon](https://www.wemakedevs.org/hackathons/nightshift) |

## Licence

[MIT](LICENSE)
