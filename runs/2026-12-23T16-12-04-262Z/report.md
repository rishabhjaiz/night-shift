# Morning report: rishabhjaiz/ghostfolio

A quiet night: 0 issues fixed, open issues stayed at 147, and the quality gate passed.

21:46 to 22:00. Stopped because: no matching issues are left

## Needs you (0)

Nothing needs you.

## Closed (0)

Nothing was closed.

## Merged, SonarQube has not confirmed it yet (0)

None.

## Ready for you (1 issue in 1 batch)

### libs/common/src/lib/routes/routes.ts, S9383

The browser loads @​angular/localize without handling a failure. Adding a .catch reports a failed load clearly and leaves a successful load as it is. The crew never merges fixes for this rule, because the tests can't tell a wrong one.

- [PR 46](https://github.com/rishabhjaiz/ghostfolio/pull/46) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzbbbnYECTRkYItY) · [Tirion's reasoning](jobs/s9383-d144b743/try-1/reasoning.md)
- 1 try, $0.03 for Omega

## Already has a pull request (87 issues in 64 batches)

Left out, because a pull request of an earlier night is still open. Merge or close it.

- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-jnug-buy-and-sell-and-buy-and-sell.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts, S6426
- apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-msft-buy-with-dividend.spec.ts, S6426
- libs/ui/src/lib/portfolio-proportion-chart/portfolio-proportion-chart.component.stories.ts, S6534
- libs/ui/src/lib/value/value.component.stories.ts, S6534
- apps/api/src/services/user/user.service.ts, S7737
- apps/client/src/app/components/admin-market-data/admin-market-data.component.ts, S7737
- apps/client/src/app/pages/portfolio/activities/activities-page.component.ts, S7737
- libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, S7737
- apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts, S7773
- apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts, S7773
- apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts, S7773
- apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts, S7773
- apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts, S7773
- apps/api/src/services/queues/data-gathering/data-gathering.processor.ts, S7773
- apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.module.ts, S7773
- apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.processor.ts, S7773
- apps/api/src/services/queues/statistics-gathering/statistics-gathering.processor.ts, S7773
- apps/client/src/app/components/portfolio-summary/portfolio-summary.component.ts, S7773
- libs/common/src/lib/helper.ts, S7773
- libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, S7773
- libs/ui/src/lib/line-chart/line-chart.component.ts, S7773
- apps/api/src/app/endpoints/auth/oidc.helper.ts, S8786
- apps/api/src/helper/mcp-oauth.helper.ts, S8786
- apps/api/src/services/i18n/i18n.service.ts, S8786
- apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S2871
- apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts, S2871
- apps/api/src/services/data-provider/data-provider.service.ts, S2871
- apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts, S2871
- apps/api/src/services/user/user.service.ts, S2871
- apps/client/src/app/components/admin-market-data/create-asset-profile-dialog/create-asset-profile-dialog.component.ts, S2871
- apps/client/src/app/components/user-account-settings/user-account-settings.component.ts, S2871
- libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, S2871
- apps/api/src/app/app.controller.ts, S9383
- apps/api/src/app/endpoints/activities/activities.controller.ts, S9383
- apps/api/src/app/endpoints/admin/admin.controller.ts, S9383
- apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S9383
- apps/api/src/main.ts, S9383
- apps/api/src/services/activities/activities.service.ts, S9383
- apps/api/src/services/benchmark/benchmark.service.ts, S9383
- apps/api/src/services/cron/cron.service.ts, S9383
- apps/api/src/services/data-provider/data-provider.service.ts, S9383
- apps/api/src/services/import/import.service.ts, S9383
- apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts, S9383
- apps/client/src/main.ts, S9383

## Left alone, as in an earlier night (11 issues in 9 batches)

The Planner decided this before, and the code is still the same. If you agree, accept the issue or mark it as a false positive in SonarQube. Then it does not come back.

- apps/client/src/app/pages/about/changelog/changelog-page.scss, [S4670](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXNbnYECTRkYIsw): Left alone since the night of 23 December, and the code is still the same. `markdown` looks like a custom Angular element rather than a typo, so the rule is most likely raising a false alarm. Renaming or removing the selector could break the page's styling.
- apps/client/src/app/pages/about/privacy-policy/privacy-policy-page.scss, [S4670](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXObnYECTRkYIsx): Left alone since the night of 23 December, and the code is still the same. `markdown` looks like an Angular component's element name rather than a typo, so SonarQube is probably raising a false alarm. Renaming or removing the selector could break the link styling.
- apps/client/src/app/pages/about/terms-of-service/terms-of-service-page.scss, [S4670](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXPbnYECTRkYIsy): Left alone since the night of 23 December, and the code is still the same. This looks like a false alarm: `markdown` is most likely a custom Angular element, not a typo. Renaming or removing the selector would break the link styling.
- apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, [S7059](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsg): Left alone since the night of 23 December, and the code is still the same. The constructor starts this work on purpose: it keeps the promise for consumers to await and handles unawaited rejections. Moving it out would change when the work starts and could require changes outside this file.
- libs/ui/src/lib/currency-selector/currency-selector.component.html, [InputWithoutLabelCheck](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZjbnYECTRkYItF): Left alone since the night of 23 December, and the code is still the same. Adding an id alone would not label the input, and a fixed aria-label here could override the caller's label or be wrong or untranslated. The right label cannot be determined from the code shown.
- libs/ui/src/lib/symbol-autocomplete/symbol-autocomplete.component.html, [InputWithoutLabelCheck](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza3bnYECTRkYItU): Left alone since the night of 23 December, and the code is still the same. This looks like a reusable Angular Material autocomplete input, so its label probably depends on where it is used. A fixed `id` or `aria-label` added here could repeat across instances or override the parent's label, and the snippet doesn't show which text is right.
- libs/ui/src/lib/carousel/carousel.component.html, [S6845](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZrbnYECTRkYItI): Left alone since the night of 23 December, and the code is still the same. The tabindex="0" on the carousel list looks deliberate, so keyboard users can focus it. Removing it would change keyboard navigation, and the template alone does not show that this is safe.
- apps/api/src/app/endpoints/symbols/symbols.controller.ts, [S4822](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS1bnYECTRkYIr2): Left alone since the night of 23 December, and the code is still the same. The finding looks real, but adding `await` would send rejected lookups through a catch block that they currently seem to skip, which could change API error responses. The catch body and the lookup method are not shown, so a behaviour-preserving fix cannot be confirmed.
- apps/api/src/services/subscription/subscription.service.ts, [S6959](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSjbnYECTRkYIrc): Left alone since the night of 23 December, and the code is still the same. Both reduce() calls sit inside `if (subscriptions.length > 0)`, so they never run on an empty array and cannot throw the error this rule warns about.

## SonarQube

SonarQube: 147 to 147 open issues, gate passed

## What went wrong

Nothing broke, but nothing was fixed either. 87 issues in 64 batches already have a pull request, and 11 issues in 9 batches were left alone as before.


## Best catch

No check stopped a bad change tonight: 0 changes were refused. The one issue in 1 batch is ready for you to review.

## Cost

- Cost: $0.03 for Omega
- Tirion: 1 runs, about $0.13 by its own estimate. This is part of your own AI plan, not a bill
- planner: $0.01
- reviewer: $0.00
- skeptic: $0.02
- reporter: $0.00
- Omega, per finished fix: $0.03
