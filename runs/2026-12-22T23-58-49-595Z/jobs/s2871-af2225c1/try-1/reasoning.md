# How Tirion worked on libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts, S2871, try 1

Times are in UTC.

## 06:20:49 Action (read_slice)

```
{
  "path": "libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts",
  "start_line": 125,
  "end_line": 235
}
```

## 06:20:49 Result (read_slice)

```
libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts lines 125-235, bytes 3771-6682 of 8826; starts inside method ngOnInit L123-125; ends inside const dialogRef L231-248
125	  }
	
	  public ngOnChanges() {
	    const startDate = this.dateOfFirstActivity ?? this.marketData()[0]?.date;
	
130	    if (!startDate) {
	      return;
	    }
	
	    let date = startDate;
	
	    const missingMarketData: { date: Date; marketPrice?: number }[] = [];
	
	    if (this.historicalDataItems()?.[0]?.date) {
	      while (
140	        isBefore(
	          date,
	          parse(this.historicalDataItems()[0].date, DATE_FORMAT, new Date())
	        )
	      ) {
	        missingMarketData.push({
	          date,
	          marketPrice: undefined
	        });
	
150	        date = addDays(date, 1);
	      }
	    }
	
	    const marketDataItems = [...missingMarketData, ...this.marketData()];
	
	    const hasMarketDataOfToday = marketDataItems.some(({ date }) => {
	      return isToday(date);
	    });
	
160	    if (!hasMarketDataOfToday) {
	      marketDataItems.push({ date: new Date() });
	    }
	
	    this.marketDataByMonth = {};
	
	    for (const marketDataItem of marketDataItems) {
	      const currentDay = parseInt(format(marketDataItem.date, 'd'), 10);
	      const key = format(marketDataItem.date, 'yyyy-MM');
	
170	      if (!this.marketDataByMonth[key]) {
	        this.marketDataByMonth[key] = {};
	      }
	
	      this.marketDataByMonth[key][
	        currentD
[shortened]
```

## 06:20:51 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts",
      "search": "    const dates = Object.keys(this.marketDataByMonth).sort();",
      "replace": "    const dates = Object.keys(this.marketDataByMonth).sort((a, b) =>\n      a.localeCompare(b)\n    );"
    }
  ]
}
```

## 06:20:51 Result (apply_patch)

```
M historical-market-data-editor.component.ts +3 -1 (lines 184-186)
```
