# Pull the plug, on a real night

The crew was killed with SIGKILL 5 times, and started again with --resume.

| Plug pulled while                   | At       | Went on with step | Back at work after |
|-------------------------------------|----------|-------------------|--------------------|
| The Planner is choosing a job       | 17:34:07 | planner           | 3.0 s              |
| Tirion is changing the code         | 17:34:24 | fix               | 3.4 s              |
| The tests are running in Docker     | 17:35:07 | check             | 6.4 s              |
| The Reviewer is reading the change  | 17:39:57 | reviewer          | 3.3 s              |
| The Skeptic is attacking the change | 17:40:04 | skeptic           | 2.8 s              |

- The night finished by itself: one job was asked for
- Restarts written in the night's own state: 5
- Jobs given to Tirion: 1 (fixed)
- Tirion runs started, cut-off ones too: 2
- Pull requests opened: 0
- Omega: $0.34, with cut-off calls at their highest possible price
