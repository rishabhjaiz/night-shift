# Morning report: rishabhjaiz/ghostfolio

The night fixed 3 issues in 1 batch, but SonarQube still shows 147 open issues and the quality gate failed.

17:34 to 17:40. Stopped because: one job was asked for

## Needs you (0)

Nothing needs you.

## Fixed on this computer (3 issues in 1 batch)

### apps/api/src/app/endpoints/admin/admin.controller.ts, S9383

Three admin actions start data gathering without handling failures, so a rejected promise could go unhandled and even stop the API process. Logging the error fixes this while the requests still return right away.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr3), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr4), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr5) · [Tirion's reasoning](jobs/s9383-3cad9799/try-1/reasoning.md)
- 1 try, $0.04 for Omega

## SonarQube

SonarQube: 147 to 147 open issues, gate failed

## What went wrong

The open issue count stayed at 147 (down by 0) despite the 3 fixes, the quality gate failed, and the run stopped because 1 job was asked for, after 5 restarts and 2 Tirion tries.

- Last sign of life 17:34, continued 17:34. Last step: checks Tests and lint pass on the untouched code
- Last sign of life 17:34, continued 17:34. Last step: tirion apps/api/src/app/endpoints/admin/admin.controller.ts S9383 try 1 started
- Last sign of life 17:34, continued 17:35. Last step: tirion apps/api/src/app/endpoints/admin/admin.controller.ts S9383 try 1 finished in 19s
- Last sign of life 17:39, continued 17:40. Last step: checks apps/api/src/app/endpoints/admin/admin.controller.ts S9383 tests, lint and limits passed
- Last sign of life 17:40, continued 17:40. Last step: reviewer apps/api/src/app/endpoints/admin/admin.controller.ts S9383 approved: Each of the three background calls now ends in a .catch that logs through the existing AdminController Logger, with the operation named and symbol and dataSource included for gatherSymbol. The handlers still return without awaiting, and the call arguments, guards, and the pre-gatherMax work are unchanged.

## Best catch

No check stopped a bad change: 0 tries were refused and no changes were refused.

## Cost

- Cost: $0.34 for Omega
- Tirion: 2 runs, about $0.17 by its own estimate. This is part of your own AI plan, not a bill
- planner: $0.02
- reviewer: $0.00
- skeptic: $0.02
- reporter: $0.00
- Omega, per finished fix: $0.34
