# Debt Crew

A night shift for technical debt. You choose which SonarQube issues matter, and a team of agents fixes them while you sleep. The full plan is in [SPEC.md](SPEC.md).

**Status: stage 2 of 7.** Today it can fix one job on your computer:

1. It reads your issues from SonarQube Cloud and groups them into jobs.
2. The **Planner** (an Omega agent) picks a job and writes a brief, or leaves a false alarm alone and says why.
3. **Tirion** changes the code in its own copy.
4. Plain code checks the change: its size, protected files, tests and lint in Docker.
5. A refused change goes back to Tirion with the reason, 2 more times by default.

It doesn't open pull requests, merge, or run all night yet.

## Try it

You need Node 24.8 or newer, git, Docker, Tirion with its own sign-in, a SonarQube Cloud token and an Anthropic API key.

```bash
npm ci --ignore-scripts
cp .env.example .env
cp tonight.example.yml tonight.yml
```

Put your keys in `.env`, and your repo and filters in `tonight.yml`. Then:

```bash
npm run crew -- --preview
```

This shows the matching issues, grouped into jobs. One job is one file and one rule, with at most 10 issues. It changes nothing on SonarQube or GitHub.

```bash
npm run crew -- --one
```

This fixes one job and pushes nothing. Everything lands in `runs/<time>/`:

| File | What it is |
|---|---|
| `night-shift.log` | What happened, one line per step |
| `events.jsonl` | The same as data |
| `jobs/<job>/try-1/change.diff` | The fix |
| `jobs/<job>/try-1/decision.json` | Tirion's short note: what, why, what else it considered |
| `jobs/<job>/try-1/reasoning.md` | How Tirion got there: its thinking, commands and edits |
| `turns/1/traces.json` | The trace of the Omega agents |

## How it stays safe

- Tirion works in a separate copy without a remote, and gets no keys and no GitHub login.
- The target's own code runs only in Docker, without network after the install.
- Changes to tests, settings, lock files and GitHub workflows are refused, and so are comments that switch a rule off.
- Known keys, token shapes and your home folder path are removed from the saved logs, reasoning and traces.

## Development

```bash
npm run lint
npm run typecheck
npm test
npm run test:docker
```

## AI tools used

- An **AI coding assistant** wrote the spec, the code and the tests.
- **Tirion** is the worker that changes the code of the repo being fixed.
- **Sonnet 5.6**, through Omega, is the Planner.

## Licence

[MIT](LICENSE)
