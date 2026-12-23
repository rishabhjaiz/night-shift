# How Tirion worked on apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts and 4 more files, S6426, try 1

Times are in UTC.

## 03:11:48 Action (grep)

```
{
  "pattern": "\\b(it|describe|test)(\\.\\w+)?\\(|\\b(fit|fdescribe|xit)\\(",
  "path": [
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts",
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts"
  ]
}
```

## 03:11:49 Action (shell)

```
cd apps/api/src/app/portfolio/calculator/roai && sed -n '45,60p' portfolio-calculator-liability.spec.ts && sed -n '60,72p' portfolio-calculator-msft-buy-from-two-data-sources.spec.ts && sed -n '48,58p' portfolio-calculator-msft-buy-with-dividend.spec.ts && sed -n '48,58p' portfolio-calculator-novn-buy-and-sell-partially.spec.ts && sed -n '48,58p' portfolio-calculator-novn-buy-and-sell.spec.ts
```

## 03:11:49 Result (grep)

```
15 matches in 5 files (5 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts
in test PortfolioCalculator L44-93
44:describe('PortfolioCalculator', () => {
--
in test compute portfolio snapshot L54-92
54:  describe('compute portfolio snapshot', () => {
55:    it.only('with liability activity', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts
in test PortfolioCalculator L56-147
56:describe('PortfolioCalculator', () => {
--
in test get current positions L66-146
66:  describe('get current positions', () => {
67:    it.only('with MSFT buy from two data sources', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts
in test PortfolioCalculator L43-183
43:describe('PortfolioCalculator', () => {
--
in test get current positions L53-182
53:  describe('get current positions', () => {
54:    it.only('with MSFT buy', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts
in test PortfolioCalculator L42-159
42:describe('PortfolioCalculator', () => {
--
in test get current positions L52-158
52:  describe('get current positions', () => {
53:    it.only('with NOVN.SW buy and sell partially', async () => {

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts
in test PortfolioCalculator L42-216
42:describe('PortfolioCalculator',
[shortened]
```

## 03:11:49 Result (shell)

```
Exit code: 0
Output:
  let portfolioCalculatorFactory: PortfolioCalculatorFactory;

  beforeEach(() => {
    PortfolioSnapshotServiceMock.reset();
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('compute portfolio snapshot', () => {
    it.only('with liability activity', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2022-01-31').getTime());

      const activities: Activity[] = [
    PortfolioSnapshotServiceMock.reset();
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with MSFT buy from two data sources', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2023-07-10').getTime());

      const activities: Activity[] = [
    RedisCacheServiceMock.reset();

    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with MSFT buy', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2023-07-10').getTime());


    portfolioCalculatorFactory = createPortfolioCalculatorFactory();
  });

  describe('get current positions', () => {
    it.only('with NOVN.SW buy and sell partially', async () => {
      jest
        .useFakeTimers()
        .setSystemTime(parseRequiredDate('2022-04-11').getTime())
[shortened]
```

## 03:11:56 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts",
      "search": "    it.only('with liability activity'",
      "replace": "    it('with liability activity'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts",
      "search": "    it.only('with MSFT buy from two data sources'",
      "replace": "    it('with MSFT buy from two data sources'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts",
      "search": "    it.only('with MSFT buy'",
      "replace": "    it('with MSFT buy'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts",
      "search": "    it.only('with NOVN.SW buy and sell partially'",
      "replace": "    it('with NOVN.SW buy and sell partially'"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts",
      "search": "    it.only('with NOVN.SW buy and sell'",
      "replace": "    it('with NOVN.SW buy and sell'"
    }
  ]
}
```

## 03:11:56 Result (apply_patch)

```
M portfolio-calculator-liability.spec.ts +1 -1 (line 55)
M portfolio-calculator-msft-buy-from-two-data-sources.spec.ts +1 -1 (line 67)
M portfolio-calculator-msft-buy-with-dividend.spec.ts +1 -1 (line 54)
M portfolio-calculator-novn-buy-and-sell-partially.spec.ts +1 -1 (line 53)
M portfolio-calculator-novn-buy-and-sell.spec.ts +1 -1 (line 53)
edit_reminder: This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts that the repository already had (with liability activity). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts that the repository already had (with MSFT buy from two data sources). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts that the repository already had (with MSFT buy). Existing tests encode current behaviour: change one only where the request changes that behaviour; if your change broke it, fix the code instead. This edit changed lines of apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts that the repository already had (wi
[shortened]
```

## 03:12:01 Thinking

I'm counting the matches: five files with three each works out to 15, which is two describe blocks plus one it block. That means there's just one test per file and nothing is skipped.
