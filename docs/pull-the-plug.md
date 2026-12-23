# Pull the plug

What happens if the computer loses power in the middle of a night? This page shows how to try it, and what came out when we did.

"Pulling the plug" means `SIGKILL`: the crew's process dies at once and gets no chance to clean up or save anything.

## Try it in a minute, without keys

You need [Node](https://nodejs.org) 24.8 or newer and git. No accounts, no Docker.

```bash
git clone https://github.com/rishabhjaiz/night-shift.git
cd night-shift
npm ci --ignore-scripts
npm run plug-test
```

This plays ten small nights: one that nobody touches, and one for each of nine places to pull the plug. The crew, its Omega workflow, the saved files and git are real. GitHub, SonarQube, Slack, Tirion and the models are pretended, so the test can count every request they get.

A night passes only if it ends just like the untouched one:

- the same jobs with the same results,
- no second pull request, merge or Slack message,
- only the step that was cut off starts again,
- Tirion never finds a half-finished edit,
- every start of Tirion still counts towards the limit.

### Result

```text
| Plug pulled while                   | Went on with | Started again | End of the night |
|-------------------------------------|--------------|---------------|------------------|
| The Planner is choosing a job       | planner      | planner       | ✅ same result    |
| Tirion is in the middle of an edit  | fix          | tirion        | ✅ same result    |
| The tests are running               | check        | checks        | ✅ same result    |
| The Reviewer is reading the change  | reviewer     | reviewer      | ✅ same result    |
| The Skeptic is attacking the change | skeptic      | skeptic       | ✅ same result    |
| GitHub just opened the pull request | publish      | nothing       | ✅ same result    |
| The crew waits for CI and SonarQube | gate         | nothing       | ✅ same result    |
| GitHub just merged the pull request | finish       | nothing       | ✅ same result    |
| The Reporter is writing the report  | the report   | reporter      | ✅ same result    |

The calm night: 2 Tirion runs, 2 pull requests, 2 merges, 2 Slack messages.
9 of 9 nights ended just like it. No second pull request, merge or Slack message.
```

"Started again: nothing" in the pull request and merge rows is the hard case. GitHub had done its part, but the crew died before it heard the answer. After the restart it looks first, finds the pull request or the merge, and doesn't do it twice.

The same nights run in [CI](../.github/workflows/ci.yml) on every change, as [`plug.test.ts`](../apps/crew/test/plug.test.ts).

## Try it with the real tools

First [set the crew up](../README.md#set-it-up) for your own repo. Then:

```bash
npm run plug-test:real
```

This fixes one job with the real agents, Tirion and Docker, and pulls the plug five times on the way. Nothing leaves your computer. To also pull it while a pull request waits for CI and SonarQube:

```bash
npm run plug-test:real -- --night
```

That is a full night with your `tonight.yml`: it opens pull requests, and merges them if you allow that. For a short one, set `stop_after: 10m` and `merge: never`. Another file works too: `--config other.yml`.

The result is printed, and saved as `plug-test.md` in the folder of that night.

### Result with the real tools

On 23 December 2026 we killed the crew six times during one job on [the ghostfolio fork](https://github.com/rishabhjaiz/ghostfolio), with real agents, Tirion, Docker, CI and SonarQube.

| Plug pulled while                           | At       | Went on with step | Back at work after |
|---------------------------------------------|----------|-------------------|--------------------|
| The Planner is choosing a job               | 17:14:58 | planner           | 3.0 s              |
| Tirion is changing the code                 | 17:15:13 | fix               | 3.4 s              |
| The tests are running in Docker             | 17:16:04 | check             | 3.6 s              |
| The Reviewer is reading the change          | 17:20:46 | reviewer          | 3.5 s              |
| The Skeptic is attacking the change         | 17:20:52 | skeptic           | 3.0 s              |
| The pull request waits for CI and SonarQube | 17:21:26 | gate              | 3.3 s              |

- The job ended normally: Tirion's fix passed every check and became [draft pull request 35](https://github.com/rishabhjaiz/ghostfolio/pull/35). There is only one.
- No finished step ran again. Only the steps that were cut off did.
- After the second kill, the crew found the Tirion that was still running, stopped it, and began that try again from clean code.
- Omega shows $0.60. The finished calls cost $0.09. A call that was cut off is counted at its highest possible price, because nobody knows what it really cost.

See for yourself: [what the test printed](../runs/2026-12-23T11-39-57-779Z/plug-test.md) · [the log of that night](../runs/2026-12-23T11-39-57-779Z/night-shift.log)

## Or do it by hand

1. Start a job:

   ```bash
   npm run crew -- --one
   ```

2. Whenever you like, kill it from a second terminal in the same folder:

   ```bash
   kill -9 "$(cat "$(ls -td runs/*/ | head -1)crew.pid")"
   ```

3. Start it again:

   ```bash
   npm run crew -- --resume
   ```

The crew says `Going on with step "..."` and carries on. `night-shift.log` in the folder of that night shows both halves.

If you kill it while the tests run on the untouched code, before the first job, there is nothing to resume yet. Then start again from step 1.

## Why it works

- Omega saves a checkpoint after every step of the [workflow](../apps/crew/src/night/workflow.ts). `--resume` goes on from the last one.
- Every step may run twice. It looks first at what is there already, on disk and on GitHub.
- Files are written in one move, so a crash can't leave half a file.
- Money and tries are saved before the call, not after it.
- A Tirion that outlived the crash is found and stopped, and its half edit is thrown away.
