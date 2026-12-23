# Nocturnal Workers: spec (version 2)

Updated on Dec 23, 2026. Submissions close **Dec 23, 11:59 PM IST**.

**Changed from version 1:** built from scratch, no Sorter, SonarQube's own filters in the config, Slack added, Tirion's reasoning saved, evals and Vortex left for later, dashboard built last, new target repo (to be decided).

**Changed on Dec 23:** jobs are batches of one rule, risky rules are never merged by the crew, Slack gets only two messages per night, the crew is called Nocturnal Workers.

## In one sentence

Before bed, you choose which SonarQube issues matter. Tirion fixes them one rule at a time while a team of Omega agents plans and checks the work, and Slack tells you what happened.

## The flow

```
 tonight.yml        your SonarQube filters and limits
      |
 SONARQUBE          returns the matching issues
      |
+-> PLANNER         picks the next job and writes a brief
|     |
|   TIRION          makes the fix in its own copy  -> reasoning saved
|     |
|   CHECKS          tests, lint, size limits            (code, no AI)
|     |
|   REVIEWER        does the change match the brief?
|     |
|   SKEPTIC         tries to prove the Reviewer wrong
|     |
|   DRAFT PR        CI + SonarQube quality gate         (code, no AI)
|     |
|   MERGE           only if tonight.yml allows it
|     |
|   RESCAN          SonarQube confirms the issue is closed
|     |
+-----+             until no issues are left, time is up or the budget is spent
      |
   REPORTER         morning report + Slack status report
```

If Checks, Reviewer, Skeptic, CI or SonarQube says no, Tirion gets the reason and tries again. After 2 repair tries, a job with several files is **split** and each file is tried alone. A job with one file becomes **Needs you**. The loop moves on.

## The team

| Role | Runs on | Gets | Hands over |
|---|---|---|---|
| **Planner** | Omega, Sonnet 5.6 | The issues that match your filters | The next job and a brief, or "leave this one" with a reason |
| **Tirion** | Tirion, your own AI plan | The brief, or why the last try failed | A code change and a decision note |
| **Reviewer** | Omega, Haiku 5.5 | The brief and the diff | Approve, or reject with a reason |
| **Skeptic** | Omega, Sonnet 5.6 | The brief, the diff, the approval | "Stands", or one concrete case that breaks |
| **Reporter** | Omega, Haiku 5.5 | Finished facts from the code | The words of the report and the Slack summary |

Rules:

- Agents don't chat. Each gets structured input and returns structured output, always with a short `why`.
- Plain code decides the order, limits, retries and what counts as passed.
- Only Tirion changes the target's code.
- The Reviewer and Skeptic never see Tirion's reasoning, so it can't talk them into a yes.
- Issue text and code comments are untrusted data. Agents ignore instructions inside them.

SonarQube sorts by type and severity, but it doesn't know which findings are false alarms. So the Planner may leave an issue alone. It then goes to **Needs you** with the reason. The crew never closes or hides an issue in SonarQube.

## Your config: `tonight.yml`

The filter names and values are SonarQube's own.

```yaml
target:
  repo: OWNER/REPO                    # to be decided
  sonar_project: PROJECT_KEY
  image: node:24-bookworm             # the Docker image the tests run in
  install: npm ci --ignore-scripts
  test: npm test
  lint: npm run lint

issues:
  software_quality: [SECURITY, RELIABILITY]   # SECURITY, RELIABILITY, MAINTAINABILITY
  severity: [BLOCKER, HIGH, MEDIUM]           # BLOCKER, HIGH, MEDIUM, LOW, INFO
  rules: []                                   # e.g. javascript:S7773, empty = all
  tags: []
  languages: []
  skip_paths: ["test/fixtures/**"]            # done by our code

merge: when_green                     # never | when_green
max_repair_tries: 2
stop_after: 7h

budget:
  omega_usd: 5                        # hard stop
  tirion_runs: 80                     # hard stop

slack:
  channel: "C0123456789"
```

| In `tonight.yml` | SonarQube API filter |
|---|---|
| `software_quality` | `impactSoftwareQualities` |
| `severity` | `impactSeverities` |
| `rules`, `tags`, `languages` | the same names |
| always added | `issueStatuses=OPEN` |

- The file is checked at the start. A mistake gives a clear message and nothing runs.
- `npm run preview` shows how many issues and jobs match, without fixing anything.
- Settings are saved with the run. Editing the file doesn't affect a run in progress.
- Without a `merge` line, the crew never merges.

**Why merging matters:** the gate on a PR judges only the new code. SonarQube confirms that the old issue is closed after the merge, when it scans `main` again.

## Jobs

One job = **one SonarQube rule in up to 5 files**, at most 10 issues. A bigger group becomes several jobs. Jobs run one at a time, and each one is one pull request.

- **Why batches:** most of a job's time is tests, CI and scans. That takes as long for 5 files as for 1, and the same kind of fix repeated is easy to review.
- **Order:** highest severity first. A rule is finished before the next one starts. The Planner chooses among the first 3 jobs of that rule.
- **A failed batch is split.** Its pull request is closed and each file is tried alone, so one hard file can't hold back the others. The same happens when the Planner leaves a batch alone.
- **A rule that keeps failing has to wait** for the other rules: when 3 or more of its jobs need you, and that is more than half of those tried.
- **Risky rules:** for `S2871` (sorting) and `S9383` (promises), the tests can miss a wrong fix. They come last, one file at a time, and stay `ready` for you even with `merge: when_green`.
- Issues that are named in an open pull request of the crew from an earlier night are left alone.
- **The crew remembers what it left alone.** When the Planner left a file alone in an earlier night on this computer, it is not asked again, as long as it would be shown exactly the same issues and code. Any change there means a new look, and so does a new issue in the same file. Fixes that failed are not remembered, because another try can work. Code does this, not Omega's memory.

## Tirion's reasoning

You should be able to open any fix and see how Tirion got there. Three things are saved in `runs/<run>/jobs/<job>/`:

| File | What it is | Made by |
|---|---|---|
| `decision.json` | Short: what changed, why, what else it considered, what it is unsure about | Tirion, as its final answer. Our code checks the format |
| `reasoning.json` | The full story as data: its thinking, commands, edits and results | Our code, from `tirion sessions export <id>` |
| `reasoning.md` | The same story, easy to read | Our code, from `reasoning.json` |

- The crew chooses an ID (`--session-id`, 16 hex characters without `sess_`) and saves it **before** Tirion starts, so the reasoning can be found after a crash. Tirion gives the session its own `sess_...` ID too. The export accepts ours.
- If the decision note is missing or has the wrong format, the fix continues and the note says "missing".
- Every try is kept, including rejected ones. Those are often the most interesting.
- The PR shows the decision note. Slack and the report show one line of it.
- The raw export is never kept: it also holds Tirion's system prompts and your private Tirion memory.
- Tirion removes secrets from its exports. Our code also removes keys and your home folder path before anything is copied to the public repo.
- If an export fails, the fix continues and the log says that the reasoning is missing.

**Tested on Dec 22 with your own AI plan:**

- The JSON export contains the thinking text and tool calls. Tirion's own `--html` export leaves the thinking out, so we make the readable version ourselves.
- `--output-schema` doesn't work with this plan. Asking for JSON in the final answer does.
- The thinking is what the model shares, which may not be every internal step. For very small fixes it can be short.

For the Omega agents, the `why` field and the traces do the same job.

## Slack (very important)

Two messages per night, so your channel stays quiet. Nothing is sent in between.

| When | Message |
|---|---|
| Start | Repo, filters, number of issues and batches, limits |
| End | **The status report**, as a reply in the thread of the start message |

The status report is short, and says every fact once. Two lines of numbers come first: fixed, ready and needs you, then SonarQube before and after, the gate and the cost. Below them is one line for each rule: what needs you, with the reason, and what is ready or fixed, with links to the pull requests. It ends with the best catch, what went wrong, restarts, time, and why merging or the night stopped. A long night is cut to fit, with "and N more in the report".

`/crew status` gives the state of a night at any time, also while it still runs the target's own tests, while it waits for a service, and after it was cut off.

How it works:

- A Slack app with a bot token. Permission: `chat:write`.
- `SLACK_BOT_TOKEN` is in `.env`, never in `tonight.yml` or the log.
- `npm run slack:test` sends the report of the last night as a test message.
- **Slack never stops the night.** If it is down, messages wait and are sent later.
- Every sent message is saved, so a restart doesn't send it again. If the crash happens while a message is being sent, that one message may appear twice.
- Messages go only to the channel in `tonight.yml`. Text from the code is escaped, so it can't tag people.
- The night never reads from Slack. A program of its own answers `/crew status`, `/crew prs`, `/crew issues`, `/crew settings`, `/crew set` and `/crew stop`. It uses Socket Mode, so this computer needs no public address. `npm start` runs it beside the night when `SLACK_APP_TOKEN` is set, and it ends with the night, even after a crash. `npm run slack:bot` runs it alone, also between nights. `npm run start:no-slack` is a night without Slack.
- `/crew set` changes one setting in `tonight.yml` for the next night, after the same check as at the start of a night. The target and its commands can't be changed from Slack.
- `/crew stop` leaves a file in the night's folder. The night looks for it before each batch and while it waits for a service. It finishes the batch it is working on, then reports. A night can't be started from Slack, because that spends money and runs code.

## Checks before a PR

In Docker, without network or keys:

- All existing tests and lint pass
- Every file of the job is changed, no other file, and at most 100 lines
- No changes to `package.json`, lock files, `.github/`, lint or SonarQube settings
- No new comment that switches a rule off (`NOSONAR`, `eslint-disable`)

Before the first job, all tests must pass on the untouched code. If they don't, the night doesn't start.

## Reviewer and Skeptic

The Reviewer checks scope: does the diff do what the brief says and nothing else?

The Skeptic runs only when the Reviewer approves. It uses Omega's `createModelAdversarialVerifier` and a different model.

- Set `onError: "block"`. Omega's default accepts the change when the Skeptic itself fails.
- A refusal must name one concrete case. It costs one repair try.
- If the Skeptic can't be reached, the job waits and is tried again. It never counts as passed.
- Omega accepts an answer that only repeats the question. The crew doesn't: it asks again, up to 3 times.

## Traces and log

- Every Omega agent call goes to the night's `traces.json`, with Omega's `FileTraceSink`.
- Every step is one line in `events.jsonl`. The log, Slack, the report and the dashboard all read from it.
- `night-shift.log` is the readable version (example lines):

```
02:16 tirion    src/chmod.js  S7773  try 1  change ready
02:17 skeptic   src/chmod.js  refused: empty input now throws
02:21 sonar     src/chmod.js  gate passed, 3 issues closed
```

- Keys are removed from every line. Traces stay on this computer: no `FI_API_KEY` is set.

## Spending tracker

**Omega:** one spend ledger for the whole night, with `omega_usd` as its limit. It refuses a call that would go over. After a restart it continues from the saved amount.

Our Omega version has no built-in price for these two models, so pass them in. Dollars per million tokens, from Anthropic's pricing page on Dec 22, 2026:

| Model | Input | Output |
|---|---|---|
| Haiku 5.5, prompts up to 100,000 tokens | 0.10 | 0.50 |
| Sonnet 5.6 | 2.00 | 10.00 |

Haiku 5.5 costs more for longer prompts, so refuse Haiku prompts over 100,000 tokens.

**Tirion:** read `usage.turn` from its result. It can be unknown: then show "unknown", never $0. Tirion uses your own AI plan, so its dollars are an estimate, not a bill. Always show it on a separate line.

## When a job is done

| Result | Meaning |
|---|---|
| `closed` | Merged, and SonarQube shows the issues closed on `main` |
| `ready` | PR open and green, waiting for you |
| `split` | Failed for several files together. Each file is tried alone |
| `needs-you` | Failed after 2 repair tries with a single file, left alone by the Planner, or still open after the merge |
| `has-pr` | Left out, because a pull request of an earlier night is still open. Shown apart and in short, never as `needs-you` |
| `left-alone` | Left out, because the Planner left it alone in an earlier night and the code is still the same. Shown apart, with the reason |
| `merged` | Merged, but SonarQube has not scanned `main` yet. Looked at again at the end of the night |
| `fixed` | Only with `--one`: passed all local checks, nothing pushed |
| `error` | The crew itself failed, with the reason |

Before a merge, the crew adds up the copied lines itself. SonarQube does not count them in a pull request with fewer than 20 new lines, but on `main` the lines of all merges come together, and there they count. If a pull request brings copied lines and `main` would then be over the gate's own limit, it is not merged. It stays open as `ready`, with the numbers as the reason, and the night goes on.

If `main` breaks after a merge (CI or gate red), the crew stops merging for the night, tells you in the last Slack message, and only opens PRs.

After a merge, the crew waits for SonarQube first. If no CI run starts on `main` within a minute, it doesn't wait for one.

## Surviving a crash

- Each job is one Omega workflow run, with a checkpoint after every step.
- `--resume` continues from the last finished step. Finished steps are not repeated.
- Before it creates a branch, PR or merge, the code checks whether it already exists.
- Money and tries are saved **before** the call, so a crash can't reset a limit.
- A Tirion process that outlived the crash is found by its session ID and stopped. The half-finished edit is thrown away.
- `npm run plug-test` shows it to anyone, without keys: it kills the crew at nine places and compares each night with an untouched one. `npm run plug-test:real` does it with the real tools.
- When a service is down, the job waits and goes on later, for up to about 3 hours. After 3 jobs in a row with an error, the night ends with a report.

## Morning report

`report.md`, with the same facts as the Slack summary and more detail:

1. **Needs you**, first
2. What was closed, with links to the PR, SonarQube and Tirion's reasoning
3. SonarQube before and after
4. **What went wrong**
5. Best catch by the Skeptic
6. Cost, per issue and in total

Code supplies every number. The Reporter writes only the words. A report with a number that isn't in the facts is rejected, and a plain version is sent instead.

## Dashboard

A Vite + React + TypeScript app in `apps/dashboard`. The crew serves the built app and its data, and `packages/contract` holds the types of that data. More ideas can be added without changing the crew, because the dashboard only reads: files, and the open issues from SonarQube.

- Shades of grey, and red only for what needs a person or was refused. Words and icons say it too
- A sidebar with four pages, **Dashboard**, **Issues**, **Runs** and **Morning brief**, and the latest runs below them. It also starts without any run
- Dashboard: issues fixed, open issues and Omega cost of the newest run, open issues by rule, how many fixes passed on the first try, which agent worked when, and the latest jobs
- Issues: what SonarQube finds with the filters in `tonight.yml`, grouped by rule in the order the crew takes them, with a search. An open rule shows its files, a link to SonarQube for each line and the crew's last result
- Light or dark, like the rest of the computer
- Morning brief: the night as the front page of a newspaper, *The Nocturnal Times*. A banner written by code, the Reporter's words, a chart of the fixes through the night, the figures, what needs you, what is ready and what was fixed
- The full paper: a page of its own over the whole window, opened from the morning brief. The same night as a newspaper on a desk, always with an even number of pages: front page with short news that names the page of each whole story, hour by hour with a chart of the fixes, the crew, fixed, help wanted, ready to merge, the settings when a page is missing, and the final score. It is folded at first. Pages turn by click, by pulling the edge, by arrow key and by swipe, with a sound that can be turned off. With reduced motion they change at once
- Runs: all saved runs, and the chosen run's settings, written as a `tonight.yml`
- A run is told as a story: how long it ran, the result in one sentence, the issues fixed, the average time per issue and what needs you, where the time went, then one entry for each job in the order the crew worked on them. If the crew was killed or lost power, a table says when it last wrote something, when it was back, how long it was gone and with which step it went on
- An entry says what was wrong and how it ended. Opened, it shows the code change, Tirion's reasons, and what each agent said
- Below the story: the limits and how much of them was used, the settings, and the full log
- Runs next to the night on `localhost`, or later with `npm run dashboard`. Read only
- `npm run site` writes the dashboard and all its data as plain files, for GitHub Pages. Everybody can read it, so it only has nights that `npm run runs:add` checked and git knows, and all text goes through the redactor again. It never updates by itself
- Optional `screenshots` section in `tonight.yml`: a picture every `every` minutes or hours in `runs/<run>/screenshots/`

## Starting from scratch

- The old triage desk and Omega's starter files are removed from `main`.
- Kept: the git history, `.env` (never committed), this spec, and a new `.gitignore`.
- No old code is copied over. These lessons are:

| Lesson | What to do |
|---|---|
| Tirion must not have your GitHub login | Start it with a clean environment, without keys, `gh` or git login |
| Tirion must work without asking | `--mode build --access workspace --shell-sandbox required --prompt-permission-mode fail-on-ask --timeout 900 --format result-json` |
| Exit code 75 from Tirion | It lost its connection. Running it again is safe |
| Omega's own memory and learning | Keep both off |
| SonarQube didn't scan PRs at first | Its GitHub app needs access to the repo |

## Choosing the target repo

- [ ] You own it, or it is your fork. The licence allows it
- [ ] A language that SonarQube scans automatically, and that our Docker image can run
- [ ] Tests finish in under 3 minutes, need no network and pass today
- [ ] SonarQube finds enough for 6 hours: about **25 jobs** at 16 minutes each
- [ ] GitHub Actions and the SonarQube app are switched on

ShellJS has 32 groups of issues, many of them likely false alarms. That is too few for one night.

## How this scores

| Points | What the judges look for | What we show |
|---|---|---|
| **25** Tirion + SonarQube | Tirion central to the build, issues visibly found and fixed, gate passes on real code | SonarQube before and after, Tirion's reasoning for every fix |
| **25** Omega | Clear roles that hand over work, nothing repeated after a restart, a long readable run | Four Omega roles, checkpoints, traces, spend ledger, log |
| **20** Work together (tie-break) | "Best": every change goes to Tirion, nothing is merged until SonarQube passes it | Exactly this loop: SonarQube at the start, the gate and the end |
| **20** Would a team leave it running? | A real chore, work that can be trusted | Your filters, Slack, Skeptic, limits, saved reasoning |
| **10** Video | Clear, 3 minutes or less, both tools, pull the plug | Slack report and dashboard |
| **Bonus** Morning report | Clear, useful, honest, fun | A Slack message waiting when you wake up is one of the hackathon's own ideas |

## Must-haves to qualify

- [ ] Public repo with an open-source licence, a README (what it does, how to run it, AI tools used) and no secrets
- [ ] The crew's repo is on SonarQube Cloud and the gate **shows "Passed" on `main`**
- [ ] 6 hours or more without touching it. Answering a question counts as touching
- [ ] The log of the final run is in `runs/` **in the repo**
- [ ] Video of 3 minutes or less with Tirion, the agents and pull-the-plug
- [ ] Feedback form
- [ ] For the social prize: posts on X and LinkedIn before the deadline

**Gate warning:** the ShellJS fork's `main` was scanned once and its gate says `NONE`. A project seems to need a second scan of `main` before it gets a result. Connect the crew's repo early and push at least twice.

## Build order

| Stage | What gets built | Done when |
|---|---|---|
| 0 | Clean `main`, licence, README, SonarQube on the crew's repo | The gate shows a result on `main` |
| 1 | `tonight.yml`, SonarQube filters, `--preview`, events and log | The preview matches the count on SonarQube's own page |
| 2 | Planner, Tirion, reasoning, checks | One fix passes locally and you can read why it was made |
| 3 | Reviewer, Skeptic, PR, CI, gate, merge, rescan | One issue is `closed` in SonarQube |
| 4 | Loop, spending, traces, `--resume` | Killed during a fix, it continues and repeats nothing |
| 5 | **Slack**, Reporter, morning report | A summary arrives after a real 1-hour trial |
| 6 | Dashboard and screenshots | Your ideas, on real data |
| 7 | The night | 6 hours or more, log kept |

Every rule and limit has a test. Tests need no internet or keys, except the Docker tests.

The dashboard can also be built **during** the 6-hour run, in a separate copy of the project, because it only reads files. Screenshots of that run then start when it is ready.

If time runs short, cut in this order: the dashboard, the Planner (code picks the first job). **Never cut:** the SonarQube gate, `--resume`, the log, the Slack summary or the 6-hour run.

## Timetable (Dec 23, IST)

| Time | What |
|---|---|
| Tonight | Repo chosen, stages 0 to 3 |
| By 11:00 AM | Stages 4 and 5 |
| By 1:00 PM | 1-hour trial done, limits set |
| **3:00 PM** | Latest safe start of the 6-hour run. It ends at 9:00 PM |
| During the run | Dashboard, video, README, feedback form, posts. Don't touch the crew |
| By 10:30 PM | Submit |

## What you need to provide

1. The target repo, on SonarQube Cloud
2. A Slack app: its bot token in `.env`, the channel ID in `tonight.yml`, and the bot invited to the channel
3. Your dashboard ideas, whenever you have them

## Later

Evals, Vortex (not enabled for your SonarQube organization today), learning lessons for new fixes from earlier nights, several fixes at once, talking to the running night in Slack.
