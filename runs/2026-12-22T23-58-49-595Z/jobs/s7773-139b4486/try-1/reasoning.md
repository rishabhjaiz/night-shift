# How Tirion worked on libs/common/src/lib/helper.ts and 2 more files, S7773, try 1

Times are in UTC.

## 04:36:21 Action (read_slice)

```
{
  "requests": [
    {
      "path": "libs/common/src/lib/helper.ts",
      "start_line": 590,
      "end_line": 615
    },
    {
      "path": "libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts",
      "start_line": 150,
      "end_line": 185
    },
    {
      "path": "libs/ui/src/lib/line-chart/line-chart.component.ts",
      "start_line": 280,
      "end_line": 320
    }
  ]
}
```

## 04:36:22 Action (grep)

```
{
  "pattern": "\\b(parseInt|parseFloat|isNaN|isFinite|NaN|Infinity)\\b|\\bNumber\\b",
  "path": [
    "libs/common/src/lib/helper.ts",
    "libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts",
    "libs/ui/src/lib/line-chart/line-chart.component.ts"
  ]
}
```

## 04:36:22 Result (read_slice)

```
libs/common/src/lib/helper.ts lines 587-618, bytes 13640-14333 of 21462
587	export function getTextColor(aColorScheme?: ColorScheme) {
	  const cssVariable = getCssVariable(
	    isDarkColorScheme(aColorScheme)
590	      ? '--light-primary-text'
	      : '--dark-primary-text'
	  );
	
	  const [r, g, b] = cssVariable.split(',');
	
	  return `${r}, ${g}, ${b}`;
	}
	
	export function getUtc(aDateString: string) {
600	  const [yearString, monthString, dayString] = aDateString.split('-');
	
	  return new Date(
	    Date.UTC(
	      parseInt(yearString, 10),
	      parseInt(monthString, 10) - 1,
	      parseInt(dayString, 10)
	    )
	  );
	}
610	
	export function hasGhostfolioPrefix(aSymbol: string) {
	  if (!aSymbol) {
	    return false;
	  }
	
	  return aSymbol.startsWith(`${ghostfolioPrefix}_`);
	}
	
libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts lines 147-188, bytes 4268-5368 of 8826; inside method ngOnChanges L127-205
147	          marketPrice: undefined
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
	      const currentDay = parseInt(format(mark
[shortened]
```

## 04:36:22 Result (grep)

```
8 matches in 3 files (3 files searched)

libs/common/src/lib/helper.ts
in fn getUtc L599-609
604:      parseInt(yearString, 10),
605:      parseInt(monthString, 10) - 1,
606:      parseInt(dayString, 10)
--
in fn isSplitRatio L726-740
734:    Number.isSafeInteger(numerator) &&
735:    Number.isSafeInteger(denominator) &&

libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts
in method ngOnChanges L127-205
167:      const currentDay = parseInt(format(marketDataItem.date, 'd'), 10);

libs/ui/src/lib/line-chart/line-chart.component.ts
in method getAnimationConfigurationForAxis L278-301
298:      from: NaN,
--
in method getGradient L303-339
318:    if (!Number.isFinite(originOffset)) {
```

## 04:36:25 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "libs/common/src/lib/helper.ts",
      "search": "      parseInt(yearString, 10),\n      parseInt(monthString, 10) - 1,\n      parseInt(dayString, 10)",
      "replace": "      Number.parseInt(yearString, 10),\n      Number.parseInt(monthString, 10) - 1,\n      Number.parseInt(dayString, 10)"
    },
    {
      "kind": "search_replace",
      "path": "libs/ui/src/lib/historical-market-data-editor/historical-market-data-editor.component.ts",
      "search": "parseInt(format(marketDataItem.date, 'd'), 10)",
      "replace": "Number.parseInt(format(marketDataItem.date, 'd'), 10)"
    },
    {
      "kind": "search_replace",
      "path": "libs/ui/src/lib/line-chart/line-chart.component.ts",
      "search": "from: NaN,",
      "replace": "from: Number.NaN,"
    }
  ],
  "then_run": "git diff --stat && node -e \"console.log(Number.parseInt===parseInt, Object.is(Number.NaN, NaN))\""
}
```

## 04:36:26 Result (apply_patch)

```
M helper.ts +3 -3 (lines 604-606)
M historical-market-data-editor.component.ts +1 -1 (line 167)
M line-chart.component.ts +1 -1 (line 298)

then_run "git diff --stat && node -e \"console.log(Number.parseInt===pa…":
Exit code: 0
Output:
 libs/common/src/lib/helper.ts                                       | 6 +++---
 .../historical-market-data-editor.component.ts                      | 2 +-
 libs/ui/src/lib/line-chart/line-chart.component.ts                  | 2 +-
 3 files changed, 5 insertions(+), 5 deletions(-)
true true
```

## 04:36:26 Action (shell)

```
git diff --stat && node -e "console.log(Number.parseInt===parseInt, Object.is(Number.NaN, NaN))"
```

## 04:36:26 Result (shell)

```
Exit code: 0
Output:
 libs/common/src/lib/helper.ts                                       | 6 +++---
 .../historical-market-data-editor.component.ts                      | 2 +-
 libs/ui/src/lib/line-chart/line-chart.component.ts                  | 2 +-
 3 files changed, 5 insertions(+), 5 deletions(-)
true true
```

## 04:36:32 Thinking

I'm checking that the line with the `currentDay` assignment fits within Prettier's 80-character limit. Counting it out, it comes to 79 characters, so it passes.
