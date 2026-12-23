# How Tirion worked on apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts and 4 more files, S6426, try 1

Times are in UTC.

## 02:12:56 Action (grep)

```
{
  "pattern": "\\b(it|describe|test)(\\.\\w+)?\\(|\\b[fx](it|describe)\\(",
  "path": "apps/api/src/app/portfolio/calculator/roai",
  "include": [
    "portfolio-calculator-baln-*.spec.ts"
  ],
  "context": 2
}
```

## 02:12:57 Action (shell)

```
cd apps/api/src/app/portfolio/calculator/roai && sed -n '45,60p' portfolio-calculator-baln-buy-and-buy.spec.ts && sed -n '45,60p' portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts && sed -n '45,60p' portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts && sed -n '45,60p' portfolio-calculator-baln-buy-and-sell.spec.ts && cat portfolio-calculator-baln-buy.spec.ts
```

## 02:12:58 Result (grep)

```
21 matches in 6 files (6 files searched)
context lines around the first 20 matches only

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts
in test PortfolioCalculator L42-159
40-});
41-
42:describe('PortfolioCalculator', () => {
43-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
44-
--
in test get current positions L52-158
50-  });
51-
52:  describe('get current positions', () => {
53:    it.only('with BALN.SW buy and buy', async () => {
54-      jest
55-        .useFakeTimers()

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts
in test PortfolioCalculator L44-188
42-});
43-
44:describe('PortfolioCalculator', () => {
45-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
46-
--
in test get current positions L54-187
52-  });
53-
54:  describe('get current positions', () => {
55:    it.only('with BALN.SW buy and sell before buy on the same day', async () => {
56-      jest
57-        .useFakeTimers()

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts
in test PortfolioCalculator L44-206
42-});
43-
44:describe('PortfolioCalculator', () => {
45-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
46-
--
in test get current positions L54-205
52-  });
53-
54:  describe('get current positions', () => {
55:    it.only('with BALN.SW buy and sell in two activities', async () => {
56-      jest
57-
[shortened]
```

## 02:12:58 Result (shell)

```
Exit code: 0
Output:
  beforeEach(() => {
    PortfolioSnapshotServiceMock.reset();
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BALN.SW buy and buy', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2021-12-18').getTime());

      const { activities, userCurrency } = loadActivitiesFromExportFile(
        'baln-buy-and-buy.json'
      );
  let portfolioCalculatorFactory: PortfolioCalculatorFactory;

  beforeEach(() => {
    PortfolioSnapshotServiceMock.reset();
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BALN.SW buy and sell before buy on the same day', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2021-12-18').getTime());

      const activities: Activity[] = [
  let portfolioCalculatorFactory: PortfolioCalculatorFactory;

  beforeEach(() => {
    PortfolioSnapshotServiceMock.reset();
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BALN.SW buy and sell in two activities', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2021-12-18').getTime());

      const activities
[shortened]
```

## 02:13:04 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts",
      "search": "    it.only('with BALN.SW buy and buy', async",
      "replace": "    it('with BALN.SW buy and buy', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts",
      "search": "    it.only('with BALN.SW buy and sell before buy on the same day', async",
      "replace": "    it('with BALN.SW buy and sell before buy on the same day', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts",
      "search": "    it.only('with BALN.SW buy and sell in two activities', async",
      "replace": "    it('with BALN.SW buy and sell in two activities', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell.spec.ts",
      "search": "    it.only('with BALN.SW buy and sell', async",
      "replace": "    it('with BALN.SW buy and sell', async"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy.spec.ts",
      "search": "    it.only(",
      "replace": "    it(",
      "allow_multiple": true
    }
  ]
}
```

## 02:13:04 Action (diff_context)

```
{}
```

## 02:13:05 Result (apply_patch)

```
M portfolio-calculator-baln-buy-and-buy.spec.ts +1 -1 (line 53)
M portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts +1 -1 (line 55)
M portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts +1 -1 (line 55)
M portfolio-calculator-baln-buy-and-sell.spec.ts +1 -1 (line 54)
M portfolio-calculator-baln-buy.spec.ts +4 -4 (lines 53, 171, 198, 225)
edit_reminder: This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts that the repository already had (with BALN.SW buy and buy). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts that the repository already had (with BALN.SW buy and sell before buy on the same day). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts that the repository already had (with BALN.SW buy and sell in two activities). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/cal
[shortened]
```

## 02:13:05 Result (diff_context)

```
diff_context worktree: 5 files changed, +8 -8
git branch main at 8ffc4677fd84, default branch main

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-buy.spec.ts: modified " M" +1 -1; hunks @@ -50,7 +50,7 @@
apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-before-buy-on-same-day.spec.ts: modified " M" +1 -1; hunks @@ -52,7 +52,7 @@
apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell-in-two-activities.spec.ts: modified " M" +1 -1; hunks @@ -52,7 +52,7 @@
apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy-and-sell.spec.ts: modified " M" +1 -1; hunks @@ -51,7 +51,7 @@
apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-buy.spec.ts: modified " M" +4 -4; hunks @@ -50,7 +50,7 @@ @@ -168,7 +168,7 @@ @@ -195,7 +195,7 @@ @@ -222,7 +222,7 @@
```
