# How Tirion worked on apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts and 1 more file, S6426, try 1

Times are in UTC.

## 03:23:35 Action (read_slice)

```
{
  "requests": [
    {
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts"
    },
    {
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-msft-buy-with-dividend.spec.ts"
    }
  ]
}
```

## 03:23:36 Action (grep)

```
{
  "pattern": "\\.only\\(",
  "path": "apps/api/src/app/portfolio/calculator"
}
```

## 03:23:36 Result (read_slice)

```
apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts lines 1-346, bytes 0-13232 of 13232
1	import {
	  createPortfolioCalculatorFactory,
	  getPerformanceByDateRange,
	  loadActivitiesFromExportFile,
	  userDummyData
	} from '@ghostfolio/api/app/portfolio/calculator/portfolio-calculator-test-utils';
	import { PortfolioCalculatorFactory } from '@ghostfolio/api/app/portfolio/calculator/portfolio-calculator.factory';
	import { CurrentRateServiceMock } from '@ghostfolio/api/app/portfolio/current-rate.service.mock';
	import { parseRequiredDate } from '@ghostfolio/api/helper/date.test-utils';
10	import { ConfigurationService } from '@ghostfolio/api/services/configuration/configuration.service';
	import { ExchangeRateDataServiceMock } from '@ghostfolio/api/services/exchange-rate-data/exchange-rate-data.service.mock';
	import { PortfolioSnapshotServiceMock } from '@ghostfolio/api/services/queues/portfolio-snapshot/portfolio-snapshot.service.mock';
	import { RedisCacheServiceMock } from '@ghostfolio/api/services/redis-cache/redis-cache.service.mock';
	import { getIntervalFromDateRange } from '@ghostfolio/common/calculation-helper';
	import { PerformanceCalculationType } from '@ghostfolio/common/types/performance-calculation-type.type';
	
	import { Big } from 'big.js';
	
	jest.mock('@ghostfolio/api/app/portfolio/current-rate.service', () => {
20	  return {
	    CurrentRateService: jest.fn().mockImplementation(() => {
	      return Current
[shortened]
```

## 03:23:36 Result (grep)

```
28 matches in 22 files (47 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts
in fn <anonymous@55:60> L55-150
55:    it.only('with BALN.SW sell before buy on the same day', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts
in fn <anonymous@77:40> L77-124
77:    it.only('with BTCUSD buy (in EUR)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts
in fn <anonymous@65:40> L65-239
65:    it.only('with BTCUSD buy (in EUR)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts
in fn <anonymous@73:50> L73-281
73:    it.only('with BTCUSD buy and sell partially', async () => {
--
in fn <anonymous@283:72> L283-344
283:    it.only('with BTCUSD buy and sell partially and fewer chart items', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts
in fn <anonymous@55:71> L55-126
55:    it.only('with BTCUSD short sell and buy on the same day (in USD)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts
in fn <anonymous@53:47> L53-73
53:    it.only('with BTCUSD short sell (in USD)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts
in fn <anonymous@53:40> L53-212
53:    it.only('with BTCUSD bu
[shortened]
```

## 03:23:39 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts",
      "search": "it.only('with BTCUSD buy and sell partially', async",
      "replace": "it('with BTCUSD buy and sell partially', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts",
      "search": "it.only('with BTCUSD buy and sell partially and fewer chart items', async",
      "replace": "it('with BTCUSD buy and sell partially and fewer chart items', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-msft-buy-with-dividend.spec.ts",
      "search": "it.only('with MSFT buy', async",
      "replace": "it('with MSFT buy', async"
    }
  ]
}
```

## 03:23:39 Result (apply_patch)

```
M portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts +2 -2 (lines 73, 283)
M portfolio-calculator-msft-buy-with-dividend.spec.ts +1 -1 (line 54)
edit_reminder: This edit changed lines of apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts that the repository already had (with BTCUSD buy and sell partially, with BTCUSD buy and sell partially and fewer chart items). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-msft-buy-with-dividend.spec.ts that the repository already had (with MSFT buy). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead.
```
