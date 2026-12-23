# How Tirion worked on apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts and 4 more files, S6426, try 1

Times are in UTC.

## 02:57:13 Action (grep)

```
{
  "pattern": "\\b(it|test|describe|xit|fit|xdescribe|fdescribe)(\\.\\w+)*\\(",
  "path": [
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-jnug-buy-and-sell-and-buy-and-sell.spec.ts"
  ],
  "context": 2
}
```

## 02:57:13 Result (grep)

```
15 matches in 5 files (5 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts
in test PortfolioCalculator L42-75
40-});
41-
42:describe('PortfolioCalculator', () => {
43-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
44-
--
in test get current positions L52-74
50-  });
51-
52:  describe('get current positions', () => {
53:    it.only('with BTCUSD short sell (in USD)', async () => {
54-      jest
55-        .useFakeTimers()

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts
in test PortfolioCalculator L42-214
40-});
41-
42:describe('PortfolioCalculator', () => {
43-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
44-
--
in test get current positions L52-213
50-  });
51-
52:  describe('get current positions', () => {
53:    it.only('with BTCUSD buy (in USD)', async () => {
54-      jest
55-        .useFakeTimers()

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts
in test PortfolioCalculator L44-112
42-});
43-
44:describe('PortfolioCalculator', () => {
45-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
46-
--
in test compute portfolio snapshot L54-111
52-  });
53-
54:  describe('compute portfolio snapshot', () => {
55:    it.only('with fee activity', async () => {
56-      jest
57-        .useFakeTimers()

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts
in test PortfolioCalculator L56-208
54-);
55-
56
[shortened]
```

## 02:57:17 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts",
      "search": "    it.only('with BTCUSD short sell (in USD)'",
      "replace": "    it('with BTCUSD short sell (in USD)'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts",
      "search": "    it.only('with BTCUSD buy (in USD)'",
      "replace": "    it('with BTCUSD buy (in USD)'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts",
      "search": "    it.only('with fee activity'",
      "replace": "    it('with fee activity'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts",
      "search": "    it.only('with GOOGL buy'",
      "replace": "    it('with GOOGL buy'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-jnug-buy-and-sell-and-buy-and-sell.spec.ts",
      "search": "    it.only('with JNUG buy and sell'",
      "replace": "    it('with JNUG buy and sell'"
    }
  ]
}
```

## 02:57:18 Result (apply_patch)

```
M portfolio-calculator-btcusd-short.spec.ts +1 -1 (line 53)
M portfolio-calculator-btcusd.spec.ts +1 -1 (line 53)
M portfolio-calculator-fee.spec.ts +1 -1 (line 55)
M portfolio-calculator-googl-buy.spec.ts +1 -1 (line 67)
M portfolio-calculator-jnug-buy-and-sell-and-buy-and-sell.spec.ts +1 -1 (line 53)
edit_reminder: This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short.spec.ts that the repository already had (with BTCUSD short sell (in USD)). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd.spec.ts that the repository already had (with BTCUSD buy (in USD)). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-fee.spec.ts that the repository already had (with fee activity). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-googl-buy.spec.ts that the repository already had (with GOOGL buy). Existing tests encode current behaviour: change one only where the request changes 
[shortened]
```
