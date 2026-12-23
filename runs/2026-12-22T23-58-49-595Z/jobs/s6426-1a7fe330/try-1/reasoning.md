# How Tirion worked on apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts and 4 more files, S6426, try 1

Times are in UTC.

## 02:43:15 Action (grep)

```
{
  "pattern": "\\b(it|test|describe)(\\.\\w+)*\\(|\\b[xf](it|describe)\\(",
  "path": [
    "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts",
    "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts",
    "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts",
    "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts",
    "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts"
  ],
  "context": 1
}
```

## 02:43:16 Result (grep)

```
19 matches in 5 files (5 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts
in test PortfolioCalculator L44-150
43-
44:describe('PortfolioCalculator', () => {
45-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
--
in test compute portfolio snapshot L54-149
53-
54:  describe('compute portfolio snapshot', () => {
55:    it.only('with valuable activity', async () => {
56-      jest

apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts
in test PortfolioCalculator (ROI) L42-157
41-
42:describe('PortfolioCalculator (ROI)', () => {
43-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
--
in test get current positions L52-156
51-
52:  describe('get current positions', () => {
53:    it.only('with BALN.SW buy and buy', async () => {
54-      jest

apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts
in test PortfolioCalculator (ROI) L43-194
42-
43:describe('PortfolioCalculator (ROI)', () => {
44-  let portfolioCalculatorFactory: PortfolioCalculatorFactory;
--
in test get current positions L53-193
52-
53:  describe('get current positions', () => {
54:    it.only('with BALN.SW buy and sell', async () => {
55-      jest

apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts
in test PortfolioCalculator (ROI) L42-254
41-
42:describe('PortfolioCalculator (ROI)', () => {
43-  let portfolioCalculatorFactory: PortfolioCalculator
[shortened]
```

## 02:43:19 Thinking

I count nine flagged items against the brief's ten, and nothing is skipped. Next I'll check whether apply_patch needs a prior read of the file, and I'll use the grep for the .only( calls to locate the edit points, since each search string is unique.

## 02:43:21 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts",
      "search": "    it.only('with valuable activity',",
      "replace": "    it('with valuable activity',"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts",
      "search": "    it.only('with BALN.SW buy and buy',",
      "replace": "    it('with BALN.SW buy and buy',"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts",
      "search": "    it.only('with BALN.SW buy and sell',",
      "replace": "    it('with BALN.SW buy and sell',"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts",
      "search": "    it.only(",
      "replace": "    it(",
      "allow_multiple": true
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts",
      "search": "    it.only(",
      "replace": "    it(",
      "allow_multiple": true
    }
  ],
  "then_run": "git diff --stat && git diff -U0 | grep '^[+-]'"
}
```

## 02:43:21 Result (apply_patch)

```
M portfolio-calculator-valuable.spec.ts +1 -1 (line 55)
M portfolio-calculator-baln-buy-and-buy.spec.ts +1 -1 (line 53)
M portfolio-calculator-baln-buy-and-sell.spec.ts +1 -1 (line 54)
M portfolio-calculator-baln-buy.spec.ts +4 -4 (lines 53, 171, 198, 225)
M portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts +2 -2 (lines 109, 209)

then_run "git diff --stat && git diff -U0 | grep '^[+-]'":
Exit code: 0
Output:
 .../calculator/roai/portfolio-calculator-valuable.spec.ts         | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts  | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy.spec.ts          | 8 ++++----
 .../portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts    | 4 ++--
 5 files changed, 9 insertions(+), 9 deletions(-)
--- a/apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts
-    it.only('with valuable activity', async () => {
+    it('with valuable activity', async () => {
--- a/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts
-    it.only('with BALN.SW buy and buy', async () => {
+    it('with BALN.SW buy and buy', async () => {
--- a/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-
[shortened]
```

## 02:43:21 Action (shell)

```
git diff --stat && git diff -U0 | grep '^[+-]'
```

## 02:43:21 Result (shell)

```
Exit code: 0
Output:
 .../calculator/roai/portfolio-calculator-valuable.spec.ts         | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts  | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts | 2 +-
 .../calculator/roi/portfolio-calculator-baln-buy.spec.ts          | 8 ++++----
 .../portfolio-calculator-baln-sell-and-buy-on-same-day.spec.ts    | 4 ++--
 5 files changed, 9 insertions(+), 9 deletions(-)
--- a/apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts
-    it.only('with valuable activity', async () => {
+    it('with valuable activity', async () => {
--- a/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts
-    it.only('with BALN.SW buy and buy', async () => {
+    it('with BALN.SW buy and buy', async () => {
--- a/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-sell.spec.ts
-    it.only('with BALN.SW buy and sell', async () => {
+    it('with BALN.SW buy and sell', async () => {
--- a/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts
+++ b/apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy.spec.ts
-    it.only('
[shortened]
```
