# How Tirion worked on apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts and 4 more files, S6426, try 1

Times are in UTC.

## 02:29:42 Action (grep)

```
{
  "pattern": "\\b(it|describe|test)(\\.\\w+)?\\(",
  "path": [
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts"
  ]
}
```

## 02:29:43 Action (shell)

```
cd apps/api/src/app/portfolio/calculator/roai && sed -n '50,60p' portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts && sed -n '72,82p' portfolio-calculator-btceur-in-base-currency-eur.spec.ts && sed -n '60,70p' portfolio-calculator-btceur.spec.ts && sed -n '68,78p;278,288p' portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts && sed -n '50,60p' portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts
```

## 02:29:43 Result (grep)

```
16 matches in 5 files (5 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts
in test PortfolioCalculator L44-152
44:describe('PortfolioCalculator', () => {
--
in test get current positions L54-151
54:  describe('get current positions', () => {
55:    it.only('with BALN.SW sell before buy on the same day', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts
in test PortfolioCalculator L58-126
58:describe('PortfolioCalculator', () => {
--
in test get current positions L76-125
76:  describe('get current positions', () => {
77:    it.only('with BTCUSD buy (in EUR)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts
in test PortfolioCalculator L46-241
46:describe('PortfolioCalculator', () => {
--
in test get current positions L64-240
64:  describe('get current positions', () => {
65:    it.only('with BTCUSD buy (in EUR)', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts
in test PortfolioCalculator L57-346
57:describe('PortfolioCalculator', () => {
--
in test get current positions L72-345
72:  describe('get current positions', () => {
73:    it.only('with BTCUSD buy and sell partially', async () => {
--
in fn <anonymous@283:72> L283-344
283:    it.only('with BTCUSD buy and sell partially and fewer chart items', async () => {

apps/api/src/ap
[shortened]
```

## 02:29:43 Result (shell)

```
Exit code: 0
Output:

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BALN.SW sell before buy on the same day', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2021-12-18').getTime());

      const activities: Activity[] = [

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BTCUSD buy (in EUR)', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2022-01-14').getTime());

      const activities: Activity[] = exportResponse.activities.map(

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with BTCUSD buy (in EUR)', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2022-01-14').getTime());

      const activities: Activity[] = exportResponse.activities.map(
      configurationService
    });
  });

  describe('get current positions', () => {
    it.only('with BTCUSD buy and sell partially', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2018-01-01').getTime());

      const { activities, userCurrency } = loadActivitiesFromExportFile(
      });

      expect(chart[0].date).toBe('2016-12-31');
    });

    it.only('with BTCUSD buy and sell partially and 
[shortened]
```

## 02:29:48 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts",
      "search": "it.only(",
      "replace": "it("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts",
      "search": "it.only(",
      "replace": "it("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts",
      "search": "it.only(",
      "replace": "it("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts",
      "search": "it.only(",
      "replace": "it(",
      "allow_multiple": true
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts",
      "search": "it.only(",
      "replace": "it("
    }
  ]
}
```

## 02:29:48 Result (apply_patch)

```
M portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts +1 -1 (line 55)
M portfolio-calculator-btceur-in-base-currency-eur.spec.ts +1 -1 (line 77)
M portfolio-calculator-btceur.spec.ts +1 -1 (line 65)
M portfolio-calculator-btcusd-buy-and-sell-partially.spec.ts +2 -2 (lines 73, 283)
M portfolio-calculator-btcusd-short-sell-and-buy-on-same-day.spec.ts +1 -1 (line 55)
edit_reminder: This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-baln-sell-before-buy-on-same-day.spec.ts that the repository already had (with BALN.SW sell before buy on the same day). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur-in-base-currency-eur.spec.ts that the repository already had (with BTCUSD buy (in EUR)). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btceur.spec.ts that the repository already had (with BTCUSD buy (in EUR)). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-btcusd-buy-and
[shortened]
```

## 02:29:54 Thinking

I'm counting the grep matches against the test structure: five files with two describes each gives ten, plus six `it` blocks, which totals the sixteen matches, so there are no other tests. I also need to check whether the `it.each(` and `it.skip` patterns were picked up by the search, and the backtick form of `it.each` was not matched, which seems fine.
