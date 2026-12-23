# How Tirion worked on apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S2871, try 1

Times are in UTC.

## 05:13:59 Action (grep)

```
{
  "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts",
  "pattern": "marketPriceDates|marketSymbolMap|chartDates|DATE_FORMAT|\\.sort\\(|localeCompare"
}
```

## 05:13:59 Action (read_slice)

```
{
  "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts",
  "start_line": 780,
  "end_line": 960
}
```

## 05:14:00 Action (grep)

```
{
  "path": "libs/common/src/lib/helper.ts",
  "pattern": "DATE_FORMAT ="
}
```

## 05:14:00 Result (grep)

```
56 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 85541
scan_start_byte: 0

apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
37:  DATE_FORMAT,
--
183:            date: format(date, DATE_FORMAT),
--
193:      .sort((a, b) => {
194:        return a.date?.localeCompare(b.date);
--
345:    const marketSymbolMap: {
--
350:      const date = format(marketSymbol.date, DATE_FORMAT, { in: utc });
--
352:      if (!marketSymbolMap[date]) {
353:        marketSymbolMap[date] = {};
--
357:        marketSymbolMap[date][getAssetProfileIdentifier(marketSymbol)] =
--
362:    const endDateString = format(this.endDate, DATE_FORMAT);
--
382:    const chartDates = sortBy(Object.keys(chartDateMap), (chartDate) => {
--
388:    const parsedChartDates = chartDates.map((chartDate) => {
--
436:        marketSymbolMap[endDateString]?.[assetProfileIdentifier] ??
--
478:        chartDates,
--
480:        marketSymbolMap,
--
570:          marketSymbolMap[endDateString]?.[
--
619:    for (const dateString of chartDates) {
--
793:    chartDates,
--
795:    marketSymbolMap,
--
802:    chartDates: string[];
--
804:    marketSymbolMap: {
--
863:    const marketPriceDates = Object.keys(marketSymbolMap)
--
865:        return !!marketSymbolMap[date][assetProfileIdentifier];
--
867:      .sort();
--
871:    for (const dateString of chartDates) {
--
879:        indexOfMarketPriceDate < marketPriceDates.length &&
880:        marketPriceDates[indexOfMarketPriceDate] <= dateString
-
[shortened]
```

## 05:14:00 Result (read_slice)

```
apps/api/src/app/portfolio/calculator/portfolio-calculator.ts lines 780-960, bytes 29030-34535 of 85541; starts inside method computeSnapshot L255-788; ends inside method getEmptyHoldingPerformance L950-982
780	      errors,
	      historicalData,
	      totalCashInBaseCurrency,
	      totalInterestWithCurrencyEffect,
	      totalLiabilitiesWithCurrencyEffect,
	      hasErrors: hasAnyHoldingPerformanceErrors || overall.hasErrors,
	      positions: positionsIncludedInHoldings
	    };
	  }
	
790	  protected getActivitiesWithMarketPrices({
	    activities,
	    assetProfile,
	    chartDates,
	    endDateString,
	    marketSymbolMap,
	    startDateString,
	    unitPriceAtEndDate,
	    unitPriceAtStartDate
	  }: {
800	    activities: PortfolioCalculatorActivityItem[];
	    assetProfile: PortfolioCalculatorActivityItem['assetProfile'];
	    chartDates: string[];
	    endDateString: string;
	    marketSymbolMap: {
	      [date: string]: { [assetProfileIdentifier: string]: Big };
	    };
	    startDateString: string;
	    unitPriceAtEndDate: Big;
	    unitPriceAtStartDate: Big;
810	  }): PortfolioCalculatorActivityItem[] {
	    if (activities.length <= 0) {
	      return [];
	    }
	
	    const assetProfileIdentifier = getAssetProfileIdentifier(assetProfile);
	    const dateStringOfFirstActivity = activities[0].date;
	
	    // Copy the items as they are enriched below. A shallow copy is sufficient
	    // because only top-level properties are written.
820	    const activitiesWithMark
[shortened]
```

## 05:14:00 Result (grep)

```
1 match in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 21462
scan_start_byte: 0

libs/common/src/lib/helper.ts
69:export const DATE_FORMAT = 'yyyy-MM-dd';
```

## 05:14:03 Thinking

I'm checking whether anything outside the class calls getActivitiesWithMarketPrices with a different map. The map passed in at line 345 is what matters, and it only gets filled at line 353, which fits what grep showed. Subclasses would pass that same map, so this looks fine.

I'm weighing whether to match the house block-return style or use the brief's concise arrow form. The brief spells out the exact form, so I'll go with that literal version.

## 05:14:04 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts",
      "search": "      .sort();\n\n    let indexOfMarketPriceDate = 0;",
      "replace": "      .sort((a, b) => a.localeCompare(b));\n\n    let indexOfMarketPriceDate = 0;"
    }
  ]
}
```

## 05:14:04 Action (grep)

```
{
  "path": "apps/api/src",
  "pattern": "getActivitiesWithMarketPrices|marketSymbolMap(\\[.*\\] = |: \\{| = )"
}
```

## 05:14:04 Result (apply_patch)

```
M portfolio-calculator.ts +1 -1 (line 867)
```

## 05:14:04 Result (grep)

```
11 matches in 5 files (513 files searched)

apps/api/src/app/portfolio/calculator/mwr/portfolio-calculator.ts
in method getHoldingPerformance L25-35
29:    marketSymbolMap: {

apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
345:    const marketSymbolMap: {
--
353:        marketSymbolMap[date] = {};
--
790:  protected getActivitiesWithMarketPrices({
--
804:    marketSymbolMap: {
--
1008:    marketSymbolMap: {
--
1551:    marketSymbolMap: {
--
1621:    activities = this.getActivitiesWithMarketPrices({

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator.ts
in method getHoldingPerformance L140-432
154:    marketSymbolMap: {

apps/api/src/app/portfolio/calculator/roi/portfolio-calculator.ts
in method getHoldingPerformance L132-242
144:    marketSymbolMap: {

apps/api/src/app/portfolio/calculator/twr/portfolio-calculator.ts
in method getHoldingPerformance L25-35
29:    marketSymbolMap: {
```
