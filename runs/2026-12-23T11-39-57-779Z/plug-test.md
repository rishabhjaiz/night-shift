# Pull the plug, on a real night

The crew was killed with SIGKILL 6 times, and started again with --resume.

| Plug pulled while                           | At       | Went on with step | Back at work after |
|---------------------------------------------|----------|-------------------|--------------------|
| The Planner is choosing a job               | 17:14:58 | planner           | 3.0 s              |
| Tirion is changing the code                 | 17:15:13 | fix               | 3.4 s              |
| The tests are running in Docker             | 17:16:04 | check             | 3.6 s              |
| The Reviewer is reading the change          | 17:20:46 | reviewer          | 3.5 s              |
| The Skeptic is attacking the change         | 17:20:52 | skeptic           | 3.0 s              |
| The pull request waits for CI and SonarQube | 17:21:26 | gate              | 3.3 s              |

- The night finished by itself: the time is up
- Restarts written in the night's own state: 6
- Jobs given to Tirion: 1 (ready)
- Tirion runs started, cut-off ones too: 2
- Pull requests opened: 1
- Omega: $0.60
