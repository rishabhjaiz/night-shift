# Debt Crew

A night shift for technical debt. You choose which SonarQube issues matter, and a team of agents fixes them while you sleep. In the morning, Slack tells you what happened.

## How it works

1. **SonarQube** gives the issues that match your filters. One job is one file and one rule, with at most 10 issues.
2. The **Planner** picks the next job and writes a brief. It may leave a false alarm alone, and says why.
3. **Tirion** changes the code in its own copy. Its reasoning is saved.
4. **Checks** without AI: size, protected files, and your tests and lint in Docker.
5. The **Reviewer** compares the change with the brief.
6. The **Skeptic** tries to prove the change wrong.
7. A **draft pull request** waits for CI and SonarQube's quality gate.
8. If you allow it, the pull request is **merged**. Then SonarQube has to confirm that the issues are closed on `main`.
9. The next job starts, until no issues are left, the time is up or a limit is reached. The **Reporter** then writes the words of the morning report.

If any check says no, Tirion gets the reason and tries again, 2 more times by default. After that the job is marked **Needs you**. The Planner, Reviewer, Skeptic and Reporter are Omega agents. Plain code decides the order, the limits and what counts as passed.

The full design is in [SPEC.md](SPEC.md).

## Set it up

You need Node 24.8 or newer, git, Docker, the GitHub CLI (`gh`), Tirion with its own sign-in, a SonarQube Cloud token and an Anthropic API key. The repo to fix needs GitHub Actions and the SonarQube Cloud app.

```bash
npm ci --ignore-scripts
cp .env.example .env
cp tonight.example.yml tonight.yml
```

Put your keys in `.env`, and your repo, filters and limits in `tonight.yml`. GitHub uses your `gh` login, or `GITHUB_TOKEN` if you set it.

For Slack, create an app with the bot permissions `chat:write` and `files:write`, invite it to your channel, put its token in `.env` and the channel ID in `tonight.yml`.

## Use it

| Command | What it does |
|---|---|
| `npm run crew -- --preview` | Shows the matching issues and jobs. Changes nothing |
| `npm run crew -- --one` | Fixes one job on this computer. Pushes nothing |
| `npm run slack:test` | Sends one test message |
| `npm run crew` | **The night.** Opens pull requests, and merges them if `merge: when_green` is set |
| `npm run crew -- --resume` | Goes on after a crash or a stop, from the last finished step |
| `npm run dashboard` | Shows your saved runs and their settings in your browser |

While the crew works, its dashboard is on `http://127.0.0.1:4310`. With a `screenshots` section in `tonight.yml`, a picture of it is saved at a fixed interval, if Chrome is installed.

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

## How it stays safe

- Without `merge: when_green`, nothing is merged. With it, only after CI and SonarQube passed on exactly that commit.
- If `main` breaks after a merge, the crew stops merging for the night.
- Tirion works in a separate copy without a remote, and gets no keys and no GitHub login.
- The target's own code runs only in Docker, without network after the install.
- Changes to tests, settings, lock files and GitHub workflows are refused, and so are comments that switch a rule off.
- The limits on time, Omega dollars and Tirion runs are saved before each call, so a crash can't reset them.
- Known keys, token shapes and your home folder path are removed from the log, reasoning, traces, Slack messages and pull requests.

## Development

```bash
npm run lint
npm run typecheck
npm test
npm run test:docker
```

The tests play whole nights against a fake GitHub, SonarQube and Slack, and kill the crew in the middle of an edit.

## AI tools used

- An **AI coding assistant** wrote the spec, the code and the tests.
- **Tirion** is the worker that changes the code of the repo being fixed.
- **Sonnet 5.6** (Planner, Skeptic) and **Haiku 5.5** (Reviewer, Reporter) run through Omega.

## Licence

[MIT](LICENSE)
