# Morning report: rishabhjaiz/ghostfolio

Closed 2 Ready for you 0 Needs you 0.

04:35 to 05:06. Stopped because: the time is up

## Needs you (0)

Nothing needs you.

## Closed (2)

### apps/client/src/app/pages/faq/overview/faq-overview-page.component.ts and 4 more files, S7655

Five components define `ngOnInit` without declaring `OnInit`. Adding the interface is a type-only change that fixes all five findings with no runtime effect.

- Files: apps/client/src/app/pages/faq/overview/faq-overview-page.component.ts, apps/client/src/app/pages/faq/saas/saas-page.component.ts, apps/client/src/app/pages/features/features-page.component.ts, apps/client/src/app/pages/portfolio/activities/create-or-update-activity-dialog/create-or-update-activity-dialog.component.ts, apps/client/src/app/pages/portfolio/activities/import-activities-dialog/import-activities-dialog.component.ts
- [PR 4](https://github.com/rishabhjaiz/ghostfolio/pull/4) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYqbnYECTRkYIs8), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYrbnYECTRkYIs9), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYtbnYECTRkYIs-), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXfbnYECTRkYIs2), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXbbnYECTRkYIs1) · [Tirion's reasoning](jobs/s7655-e173e97b/try-1/reasoning.md)
- 1 tries, $0.04 for Omega

### apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts, S7655

The component defines ngOnInit without declaring OnInit. Adding the interface is a type-only change that removes the issue without changing runtime behaviour.

- [PR 5](https://github.com/rishabhjaiz/ghostfolio/pull/5) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXnbnYECTRkYIs5) · [Tirion's reasoning](jobs/s7655-8e802d62/try-1/reasoning.md)
- 1 tries, $0.02 for Omega

## Merged, SonarQube has not confirmed it yet (0)

None.

## Ready for you (0)

No pull request is waiting.

## SonarQube

SonarQube: 178 to 172 open issues, gate passed

## What went wrong

Nothing


## Best catch

No change had to be stopped

## Cost

- Cost: $0.05 for Omega
- Tirion: 2 runs, about $0.41 by its own estimate. This is part of your own AI plan, not a bill
- planner: $0.02
- reviewer: $0.00
- skeptic: $0.03
- reporter: $0.00
- Omega, per finished fix: $0.03
