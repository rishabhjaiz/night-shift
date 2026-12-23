# Morning report: rishabhjaiz/ghostfolio

25 issues closed in 8 batches, 74 more are ready for you in 21 batches, and 11 issues in 9 batches need you.

05:37 to 12:40. Stopped because: the time is up

## Needs you (11 issues in 9 batches)

### apps/client/src/app/pages/about/changelog/changelog-page.scss, S4670

`markdown` looks like an Angular component's element name rather than a typo, so this is very likely a false alarm. Renaming or removing the selector could break the page's styling.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXNbnYECTRkYIsw)
- 0 tries, $0.01 for Omega

### apps/client/src/app/pages/about/privacy-policy/privacy-policy-page.scss, S4670

This looks like a false alarm: `markdown` is a custom Angular component element, not a typo for an HTML tag. Renaming or removing the selector could break the link styling.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXObnYECTRkYIsx)
- 0 tries, $0.01 for Omega

### apps/client/src/app/pages/about/terms-of-service/terms-of-service-page.scss, S4670

`markdown` looks like an Angular component's element name rather than a typo, and the styles under `::ng-deep` target it on purpose. Renaming or removing the selector would likely break the link styling.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXPbnYECTRkYIsy)
- 0 tries, $0.01 for Omega

### apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S7059

The constructor starts the snapshot on purpose, keeps the promise for consumers to await and already handles rejection. Moving it out would change when the work starts and could affect code outside this file.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsg), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsh)
- 0 tries, $0.01 for Omega

### libs/ui/src/lib/currency-selector/currency-selector.component.html, InputWithoutLabelCheck

This is a matInput in a reusable selector, so its id and label are likely supplied by Angular Material and the surrounding form, which this template alone does not show. A fixed id could be duplicated, and a generic aria-label could override the real label.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZjbnYECTRkYItF)
- 0 tries, $0.01 for Omega

### libs/ui/src/lib/symbol-autocomplete/symbol-autocomplete.component.html, InputWithoutLabelCheck

This is a reusable autocomplete input, so its label probably depends on where it is used, which the shown code does not reveal. A made-up label here could be wrong, untranslated or override the caller's label.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza3bnYECTRkYItU)
- 0 tries, $0.01 for Omega

### libs/ui/src/lib/carousel/carousel.component.html, S6845

The `tabindex="0"` may be how keyboard users reach the carousel, and the shown template cannot rule that out. Removing it would change the tab order and could make accessibility worse.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZrbnYECTRkYItI)
- 0 tries, $0.01 for Omega

### apps/api/src/app/endpoints/symbols/symbols.controller.ts, S4822

The finding looks real, since a rejected promise returned without `await` skips this catch. Adding `await` could change the error clients get, and the excerpt does not show what the catch does.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS1bnYECTRkYIr2)
- 0 tries, $0.01 for Omega

### apps/api/src/services/subscription/subscription.service.ts, S6959

This is a false alarm: reduce() without an initial value only throws on an empty array, and line 203 already rules that out.

- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSjbnYECTRkYIrc), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSjbnYECTRkYIrd)
- 0 tries, $0.01 for Omega

## Closed (25 issues in 8 batches)

### apps/api/src/services/data-provider/data-provider.service.ts, S1143

A `return` inside `finally` can silently override other returns and errors. Returning after the try/catch gives the same result with clearer control flow.

- [PR 6](https://github.com/rishabhjaiz/ghostfolio/pull/6) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRgbnYECTRkYIrO) · [Tirion's reasoning](jobs/s1143-c7ba6a1b/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/api/src/app/app.controller.ts, S7059

Nest has a lifecycle hook for startup work, so this call can leave the constructor with a very small change. The other job's constructor stores a promise that consumers await, so changing it carries more risk.

- [PR 7](https://github.com/rishabhjaiz/ghostfolio/pull/7) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVqbnYECTRkYIsl) · [Tirion's reasoning](jobs/s7059-554ffb73/try-1/reasoning.md)
- 1 try, $0.02 for Omega

### apps/client/src/app/components/rule/rule-settings-dialog/rule-settings-dialog.html and 4 more files, InputWithoutLabelCheck

Adding accessible names helps screen reader users and clears nine findings across five files without changing how the forms work. The other job's inputs are in reusable components, where a fixed name could override a label supplied by the parent.

- Files: apps/client/src/app/components/rule/rule-settings-dialog/rule-settings-dialog.html, apps/client/src/app/pages/portfolio/fire/fire-page.html, libs/ui/src/lib/account-balances/account-balances.component.html, libs/ui/src/lib/activities-filter/activities-filter.component.html, libs/ui/src/lib/assistant/assistant.html
- [PR 8](https://github.com/rishabhjaiz/ghostfolio/pull/8) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWnbnYECTRkYIsq), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWnbnYECTRkYIsr), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWnbnYECTRkYIss), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWnbnYECTRkYIst), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXlbnYECTRkYIs4), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzalbnYECTRkYItS), [issue 7](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzalbnYECTRkYItT), [issue 8](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzagbnYECTRkYItP), [issue 9](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZqbnYECTRkYItH) · [Tirion's reasoning](jobs/inputwithoutlabelcheck-5eb8a03c/try-1/reasoning.md)
- 1 try, $0.05 for Omega

### libs/ui/src/lib/tags-selector/tags-selector.component.html, InputWithoutLabelCheck

The tag input has no label of its own in the flagged markup, and an aria-label names it for screen readers without changing how it works.

- [PR 9](https://github.com/rishabhjaiz/ghostfolio/pull/9) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZ9bnYECTRkYItJ) · [Tirion's reasoning](jobs/inputwithoutlabelcheck-bcb8223d/try-1/reasoning.md)
- 1 try, $0.02 for Omega

### libs/ui/src/lib/top-holdings/top-holdings.component.html, S5256

The expanded list of parent holdings is a data table without headers, so screen reader users cannot tell what each value means. Hidden headers fix this without changing how it looks.

- [PR 10](https://github.com/rishabhjaiz/ghostfolio/pull/10) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzaGbnYECTRkYItN) · [Tirion's reasoning](jobs/s5256-3a8839e5/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### libs/ui/src/lib/assistant/assistant.scss, S4656

`display: flex` is declared twice with the same value in the same block, so removing the first copy does not change how anything looks.

- [PR 11](https://github.com/rishabhjaiz/ghostfolio/pull/11) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZobnYECTRkYItG) · [Tirion's reasoning](jobs/s4656-9c20d993/try-1/reasoning.md)
- 1 try, $0.01 for Omega

### libs/ui/src/lib/world-map-chart/world-map-chart.component.ts, S2201

`map` is used only for its side effects and the array it returns is thrown away. `forEach` does the same work and says what is meant.

- [PR 12](https://github.com/rishabhjaiz/ghostfolio/pull/12) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza6bnYECTRkYItV), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza6bnYECTRkYItW), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza6bnYECTRkYItX) · [Tirion's reasoning](jobs/s2201-61d154f6/try-1/reasoning.md)
- 1 try, $0.02 for Omega

### apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts and 4 more files, S6426

Leftover `.only()` makes Jest skip any other test in the same file, so failures there could go unnoticed. Removing it is a tiny test-only change, and this job clears the most findings of the three (8).

- Files: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy.spec.ts
- [PR 13](https://github.com/rishabhjaiz/ghostfolio/pull/13) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUjbnYECTRkYIsB), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVNbnYECTRkYIsS), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUPbnYECTRkYIsA), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUlbnYECTRkYIsD), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVLbnYECTRkYIsO), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVLbnYECTRkYIsP), [issue 7](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVLbnYECTRkYIsQ), [issue 8](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVLbnYECTRkYIsR) · [Tirion's reasoning](jobs/s6426-e535a4fd/try-1/reasoning.md)
- 1 try, $0.05 for Omega

## Merged, SonarQube has not confirmed it yet (0)

None.

## Ready for you (74 issues in 21 batches)

### apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts and 4 more files, S6426

Leftover `.only()` calls can silently skip other tests in the same file. Removing them is a tiny, test-only change, and this job clears the most findings of the three equally severe jobs.

- Files: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts
- [PR 14](https://github.com/rishabhjaiz/ghostfolio/pull/14) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUkbnYECTRkYIsC), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVKbnYECTRkYIsN), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzT_bnYECTRkYIr_), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUsbnYECTRkYIsI), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUsbnYECTRkYIsJ), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzTqbnYECTRkYIr-) · [Tirion's reasoning](jobs/s6426-b8544e98/try-1/reasoning.md)
- 1 try, $0.05 for Omega

### apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts and 4 more files, S6426

Leftover `.only()` calls can silently skip other tests in the same file. Removing them is a small test-only change, and this job clears the most findings (10) among jobs of equal severity.

- Files: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts
- [PR 15](https://github.com/rishabhjaiz/ghostfolio/pull/15) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUpbnYECTRkYIsG), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVYbnYECTRkYIsf), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVRbnYECTRkYIsV), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVXbnYECTRkYIsb), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVXbnYECTRkYIsc), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVXbnYECTRkYIsd), [issue 7](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVXbnYECTRkYIse), [issue 8](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVUbnYECTRkYIsY), [issue 9](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVUbnYECTRkYIsZ) · [Tirion's reasoning](jobs/s6426-1a7fe330/try-1/reasoning.md)
- 1 try, $0.06 for Omega

### apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts and 4 more files, S6426

A leftover `.only()` makes Jest skip every other test in the same file, so a test added there later would silently never run. Removing it is a one-line change in each of five files.

- Files: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-jnug-buy-and-sell-and-buy-and-sell.spec.ts
- [PR 16](https://github.com/rishabhjaiz/ghostfolio/pull/16) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUtbnYECTRkYIsK), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUobnYECTRkYIsF), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUqbnYECTRkYIsH), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVPbnYECTRkYIsU), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzTZbnYECTRkYIr9) · [Tirion's reasoning](jobs/s6426-83d292d3/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts and 4 more files, S6426

These `.only` calls look like debugging leftovers and would silently skip any other tests in the same file. Removing them clears five findings, more than the other job, without touching production code.

- Files: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts
- [PR 17](https://github.com/rishabhjaiz/ghostfolio/pull/17) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzTXbnYECTRkYIr8), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVJbnYECTRkYIsM), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzUmbnYECTRkYIsE), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVObnYECTRkYIsT), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVIbnYECTRkYIsL) · [Tirion's reasoning](jobs/s6426-ac458d19/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts and 1 more file, S6426

Leftover `.only` makes Jest skip any other tests in the same file, so they can break unnoticed. Removing it is a three-line, test-only fix.

- Files: apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-msft-buy-with-dividend.spec.ts
- [PR 18](https://github.com/rishabhjaiz/ghostfolio/pull/18) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVTbnYECTRkYIsW), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVTbnYECTRkYIsX), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVWbnYECTRkYIsa) · [Tirion's reasoning](jobs/s6426-5383c767/try-1/reasoning.md)
- 1 try, $0.03 for Omega

### libs/ui/src/lib/portfolio-proportion-chart/portfolio-proportion-chart.component.stories.ts and 1 more file, S6534

These Storybook sample values have more digits than a JavaScript number can hold, so the extra digits are already dropped at runtime. Writing the value that is actually stored removes the warnings without changing what the stories show.

- Files: libs/ui/src/lib/portfolio-proportion-chart/portfolio-proportion-chart.component.stories.ts, libs/ui/src/lib/value/value.component.stories.ts
- [PR 19](https://github.com/rishabhjaiz/ghostfolio/pull/19) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzajbnYECTRkYItQ), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzajbnYECTRkYItR), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzaEbnYECTRkYItK), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzaEbnYECTRkYItL), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzaEbnYECTRkYItM) · [Tirion's reasoning](jobs/s6534-c85fc8fe/try-1/reasoning.md)
- 1 try, $0.06 for Omega

### apps/api/src/services/user/user.service.ts and 3 more files, S7737

These are small signature changes in four files that remove all five findings. Each default still applies when nothing is passed, so existing calls behave the same.

- Files: apps/api/src/services/user/user.service.ts, apps/client/src/app/components/admin-market-data/admin-market-data.component.ts, apps/client/src/app/pages/portfolio/activities/activities-page.component.ts, libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts
- [PR 20](https://github.com/rishabhjaiz/ghostfolio/pull/20) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzO1bnYECTRkYIrC), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWkbnYECTRkYIsp), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXXbnYECTRkYIsz), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXXbnYECTRkYIs0), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZAbnYECTRkYItE) · [Tirion's reasoning](jobs/s7737-d6e8d32c/try-2/reasoning.md)
- 2 tries, $0.05 for Omega
- Refused by reviewer: The change is incomplete for the admin-market-data component: the brief says to keep sortColumn and sortDirection without new defaults, which matches the diff, but the loadData default `= {}` will now make pageIndex undefined only if the parameter is omitted, and the brief requires pageIndex 0 in that case, which the destructuring default provides, so this is fine. However, the user.service change

### apps/api/src/services/queues/data-gathering/data-gathering.processor.ts and 4 more files, S7773

`Number.parseInt` and `Number.parseFloat` are the same functions as the globals, so this clears six findings in five files with no change in behaviour.

- Files: apps/api/src/services/queues/data-gathering/data-gathering.processor.ts, apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.module.ts, apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.processor.ts, apps/api/src/services/queues/statistics-gathering/statistics-gathering.processor.ts, apps/client/src/app/components/portfolio-summary/portfolio-summary.component.ts
- [PR 21](https://github.com/rishabhjaiz/ghostfolio/pull/21) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRAbnYECTRkYIrF), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRAbnYECTRkYIrG), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRBbnYECTRkYIrH), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRSbnYECTRkYIrI), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzQrbnYECTRkYIrE), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWvbnYECTRkYIsu) · [Tirion's reasoning](jobs/s7773-0bd58c35/try-1/reasoning.md)
- 1 try, $0.05 for Omega

### apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts and 4 more files, S7773

This job clears the most issues at this severity, and each can be fixed without changing behaviour. The one trap is the missing-rate check at line 116, which needs `Number(...)` inside `Number.isNaN`.

- Files: apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts, apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts, apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts, apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts, apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts
- [PR 22](https://github.com/rishabhjaiz/ghostfolio/pull/22) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzTCbnYECTRkYIr6), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRWbnYECTRkYIrK), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRjbnYECTRkYIrR), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRabnYECTRkYIrL), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRabnYECTRkYIrM), [issue 6](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSIbnYECTRkYIrU), [issue 7](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSIbnYECTRkYIrV), [issue 8](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSIbnYECTRkYIrW), [issue 9](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSIbnYECTRkYIrX) · [Tirion's reasoning](jobs/s7773-ba053856/try-1/reasoning.md)
- 1 try, $0.05 for Omega

### libs/common/src/lib/helper.ts and 2 more files, S7773

`Number.parseInt` is the same function as `parseInt`, and `Number.NaN` is the same value as `NaN`. All five issues can be fixed without changing behaviour.

- Files: libs/common/src/lib/helper.ts, libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, libs/ui/src/lib/line-chart/line-chart.component.ts
- [PR 23](https://github.com/rishabhjaiz/ghostfolio/pull/23) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzbgbnYECTRkYItZ), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzbgbnYECTRkYIta), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzbgbnYECTRkYItb), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZAbnYECTRkYItC), [issue 5](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzadbnYECTRkYItO) · [Tirion's reasoning](jobs/s7773-139b4486/try-1/reasoning.md)
- 1 try, $0.03 for Omega

### apps/api/src/app/endpoints/auth/oidc.helper.ts and 2 more files, S8786

These patterns can take quadratic time on long runs of slashes or many colons. Small regex changes fix that and give the same results.

- Files: apps/api/src/app/endpoints/auth/oidc.helper.ts, apps/api/src/helper/mcp-oauth.helper.ts, apps/api/src/services/i18n/i18n.service.ts
- [PR 24](https://github.com/rishabhjaiz/ghostfolio/pull/24) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSzbnYECTRkYIr1), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSubnYECTRkYIr0), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzShbnYECTRkYIra), [issue 4](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzShbnYECTRkYIrb) · [Tirion's reasoning](jobs/s8786-34514d6f/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts, S2871

The code sorts [date, data] pairs by turning each pair into a string, which only works by accident. Comparing the date keys directly keeps the same order and says what is meant.

- [PR 25](https://github.com/rishabhjaiz/ghostfolio/pull/25) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRWbnYECTRkYIrJ) · [Tirion's reasoning](jobs/s2871-ec14cb05/try-1/reasoning.md)
- 1 try, $0.02 for Omega

### apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S2871

The list holds date strings, so an explicit string comparison should keep the same order and clear the warning. It is the lowest-risk of the three HIGH jobs, because the other lists may contain underscores or mixed-case codes that localeCompare could reorder.

- [PR 26](https://github.com/rishabhjaiz/ghostfolio/pull/26) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsi) · [Tirion's reasoning](jobs/s2871-56e03e0d/try-1/reasoning.md)
- 1 try, $0.09 for Omega

### apps/api/src/services/data-provider/data-provider.service.ts, S2871

The list holds data source names, so an explicit string comparison clears the finding and should keep today's order. The other two jobs sort currencies and permissions, where mixed upper and lower case could change the order with localeCompare.

- [PR 27](https://github.com/rishabhjaiz/ghostfolio/pull/27) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzRgbnYECTRkYIrN) · [Tirion's reasoning](jobs/s2871-cdfb31fe/try-1/reasoning.md)
- 1 try, $0.05 for Omega

### apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts, S2871

An explicit compare function should clear this HIGH finding in the shared currency list without changing its order. The suggested `localeCompare` could change the order of mixed-case currency codes.

- [PR 28](https://github.com/rishabhjaiz/ghostfolio/pull/28) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzSIbnYECTRkYIrY) · [Tirion's reasoning](jobs/s2871-72a5bc48/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/client/src/app/components/admin-market-data/create-asset-profile-dialog/create-asset-profile-dialog.component.ts, S2871

These are currency codes, so an explicit string comparison should keep today's order for uppercase codes and clears the finding with a one-line change. It is the safest of the three equally severe jobs.

- [PR 29](https://github.com/rishabhjaiz/ghostfolio/pull/29) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzWCbnYECTRkYIsn) · [Tirion's reasoning](jobs/s2871-e9d355e0/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/client/src/app/components/user-account-settings/user-account-settings.component.ts, S2871

This sorts locale strings for the account settings, so an explicit localeCompare is a small, safe fix that keeps the expected order and clears the finding.

- [PR 30](https://github.com/rishabhjaiz/ghostfolio/pull/30) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXHbnYECTRkYIsv) · [Tirion's reasoning](jobs/s2871-4a8f93cf/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, S2871

The keys appear to be ISO-style date strings, since they are passed to parseISO. For these, localeCompare gives the same order as the default sort, so the finding goes away without changing behaviour.

- [PR 31](https://github.com/rishabhjaiz/ghostfolio/pull/31) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZAbnYECTRkYItD) · [Tirion's reasoning](jobs/s2871-af2225c1/try-1/reasoning.md)
- 1 try, $0.03 for Omega

### apps/api/src/services/user/user.service.ts, S2871

This is the only job, rated HIGH. An explicit comparator can state the current sort order, which should clear the finding without changing what callers receive.

- [PR 32](https://github.com/rishabhjaiz/ghostfolio/pull/32) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzO1bnYECTRkYIrB) · [Tirion's reasoning](jobs/s2871-ac7d7eeb/try-1/reasoning.md)
- 1 try, $0.04 for Omega

### apps/api/src/app/endpoints/admin/admin.controller.ts, S9383

Three admin endpoints start data gathering without handling failures, so a rejection can go unhandled and may take down the API process. A logging .catch on each call fixes this without making the requests wait.

- [PR 33](https://github.com/rishabhjaiz/ghostfolio/pull/33) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr3), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr4), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzS-bnYECTRkYIr5) · [Tirion's reasoning](jobs/s9383-3cad9799/try-1/reasoning.md)
- 1 try, $0.03 for Omega

### apps/api/src/app/endpoints/activities/activities.controller.ts, S9383

If the background data gathering after saving an activity fails, nothing handles the rejection, which can terminate the API process. Logging it with a .catch fixes that without making the user wait.

- [PR 34](https://github.com/rishabhjaiz/ghostfolio/pull/34) · [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzTTbnYECTRkYIr7) · [Tirion's reasoning](jobs/s9383-8d384241/try-1/reasoning.md)
- 1 try, $0.03 for Omega

## Split up, each file was tried alone (9 issues in 3 batches)

### apps/client/src/app/pages/about/changelog/changelog-page.scss and 2 more files, S4670

Each file is tried alone. This looks like a false alarm: `markdown` is not a standard HTML tag, but it is most likely a custom Angular component element. Renaming or removing the selector would probably break the page styling.

- Files: apps/client/src/app/pages/about/changelog/changelog-page.scss, apps/client/src/app/pages/about/privacy-policy/privacy-policy-page.scss, apps/client/src/app/pages/about/terms-of-service/terms-of-service-page.scss
- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXNbnYECTRkYIsw), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXObnYECTRkYIsx), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzXPbnYECTRkYIsy)
- 0 tries, $0.01 for Omega

### apps/api/src/app/app.controller.ts and 1 more file, S7059

Each file is tried alone. The calculator starts its snapshot work in the constructor on purpose and handles rejections explicitly, so moving it could change what callers rely on. The controller looks fixable, but the two files need to be judged separately.

- Files: apps/api/src/app/app.controller.ts, apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVqbnYECTRkYIsl), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsg), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzVjbnYECTRkYIsh)
- 0 tries, $0.01 for Omega

### libs/ui/src/lib/currency-selector/currency-selector.component.html and 2 more files, InputWithoutLabelCheck

Each file is tried alone. These are reusable Angular Material inputs whose labels may come from outside the shown code. A fixed `id` could be duplicated on a page, and a blanket `aria-label` could override the visible label that screen readers announce.

- Files: libs/ui/src/lib/currency-selector/currency-selector.component.html, libs/ui/src/lib/symbol-autocomplete/symbol-autocomplete.component.html, libs/ui/src/lib/tags-selector/tags-selector.component.html
- [issue 1](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZjbnYECTRkYItF), [issue 2](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFza3bnYECTRkYItU), [issue 3](https://sonarcloud.io/project/issues?id=rishabhjaiz_ghostfolio&open=AaKfFzZ9bnYECTRkYItJ)
- 0 tries, $0.01 for Omega

## SonarQube

SonarQube: 172 to 147 open issues, gate failed

## What went wrong

Merging stopped because SonarQube's gate failed on main after a merge, and the run ended because the time was up. Open issues still fell from 172 to 147.

- Merging was stopped: SonarQube's gate failed on main after a merge

## Best catch

A reviewer refused one of 30 tries, a change to apps/api/src/services/user/user.service.ts and 3 more files for rule S7737, so it never reached main. The refusal note is unclear, so check that change by hand.

## Cost

- Cost: $1.29 for Omega
- Tirion: 30 runs, about $5.19 by its own estimate. This is part of your own AI plan, not a bill
- planner: $0.54
- reviewer: $0.04
- skeptic: $0.71
- reporter: $0.00
- Omega, per finished fix: $0.04
