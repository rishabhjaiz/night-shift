# Debt Crew

A night shift for technical debt. You choose which SonarQube issues matter, and a team of agents fixes them while you sleep. The full plan is in [SPEC.md](SPEC.md).

**Status: stage 1 of 7.** Today it reads your issues from SonarQube Cloud and shows the jobs for the night. It doesn't fix anything yet.

## Try it

You need Node 24.8 or newer and a SonarQube Cloud token.

```bash
npm ci --ignore-scripts
cp .env.example .env
cp tonight.example.yml tonight.yml
```

Put your token in `.env`, and your repo and filters in `tonight.yml`. Then:

```bash
npm run crew -- --preview
```

This shows the matching issues, grouped into jobs. One job is one file and one rule, with at most 10 issues. It changes nothing on SonarQube or GitHub.

## Development

```bash
npm run lint
npm run typecheck
npm test
```

## AI tools used

- An **AI coding assistant** wrote the spec, the code and the tests.
- **Tirion** will be the worker that changes the code of the repo being fixed (stage 2).

## Licence

[MIT](LICENSE)
