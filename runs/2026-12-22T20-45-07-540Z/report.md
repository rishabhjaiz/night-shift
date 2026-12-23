# Morning report: rishabhjaiz/ghostfolio

Closed 3 Ready for you 0 Needs you 0.

02:19 to 03:22. Stopped because: the time is up

## Needs you (0)

Nothing needs you.

## Closed (3)

### apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts, S7655

The dialog has an ngOnInit method but Sonar reports that it does not declare OnInit (rated BLOCKER). Adding the interface only affects type checking, so the dialog behaves the same.

- [PR 1](https://github.com/rishabhjaiz/ghostfolio/pull/1) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYAbnYECTRkYIs6) · [Tirion's reasoning](jobs/s7655-4a48288e/try-2/reasoning.md)
- 2 tries, $0.03 for Omega
- Refused by tirion: A command needed an approval that nobody can give at night, such as deleting a file

### apps/client/src/app/pages/accounts/transfer-balance/transfer-balance-dialog.component.ts, S7655

The component has an ngOnInit method but does not declare OnInit. Adding it clears this blocker finding and lets TypeScript check the method, with no change at runtime.

- [PR 2](https://github.com/rishabhjaiz/ghostfolio/pull/2) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYWbnYECTRkYIs7) · [Tirion's reasoning](jobs/s7655-28547f2a/try-1/reasoning.md)
- 1 tries, $0.03 for Omega

### apps/client/src/app/pages/demo/demo-page.component.ts, S7655

This is one of the BLOCKER findings, and the fix is very small: declare that the class implements OnInit. It only adds a type check and does not change what the page does.

- [PR 3](https://github.com/rishabhjaiz/ghostfolio/pull/3) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzYxbnYECTRkYIs_) · [Tirion's reasoning](jobs/s7655-96b8de1b/try-1/reasoning.md)
- 1 tries, $0.02 for Omega

## Merged, SonarQube has not confirmed it yet (0)

None.

## Ready for you (0)

No pull request is waiting.

## SonarQube

SonarQube: 181 to 178 open issues, gate passed

## What went wrong

Nothing


## Best catch

No change had to be stopped

## Cost

- Cost: $0.08 for Omega
- Tirion: 4 runs, about $0.37 by its own estimate, 1 runs unknown. This is part of your own AI plan, not a bill
- planner: $0.05
- reviewer: $0.00
- skeptic: $0.03
- reporter: $0.00
- Omega, per finished fix: $0.03
