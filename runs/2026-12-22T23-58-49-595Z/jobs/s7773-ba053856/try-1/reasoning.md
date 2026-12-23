# How Tirion worked on apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts and 4 more files, S7773, try 1

Times are in UTC.

## 04:24:52 Action (grep)

```
{
  "pattern": "\\b(parseInt|parseFloat|isNaN)\\(",
  "path": [
    "apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts",
    "apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts",
    "apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts",
    "apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts"
  ],
  "context": 4
}
```

## 04:24:53 Action (read_slice)

```
{
  "requests": [
    {
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "start_line": 95,
      "end_line": 140
    },
    {
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "start_line": 335,
      "end_line": 425
    },
    {
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "start_line": 490,
      "end_line": 550
    }
  ]
}
```

## 04:24:53 Result (grep)

```
5 matches in 4 files (4 files searched)

apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts
in method getMaxDailyRequests L454-461
451-      });
452-  }
453-
454-  private async getMaxDailyRequests() {
455:    return parseInt(
456-      (await this.propertyService.getByKey<string>(
457-        PROPERTY_DATA_SOURCES_GHOSTFOLIO_DATA_PROVIDER_MAX_REQUESTS
458-      )) || '0',
459-      10

apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts
in method getHistorical L68-111
93-          isAfter(from, parse(key, DATE_FORMAT, new Date())) &&
94-          isBefore(to, parse(key, DATE_FORMAT, new Date()))
95-        ) {
96-          response[key] = {
97:            marketPrice: parseFloat(timeSeries['4a. close (USD)'])
98-          };
99-        }
100-      }
101-

apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts
in fn <anonymous@181:17> L181-190
184-                  aliases: FinancialModelingPrepService.countriesMapping,
185-                  dataSource: this.getName(),
186-                  name: countryName
187-                }),
188:                weight: parseFloat(`${weightPercentage}`) / 100
189-              };
190-            })
191-            .filter(({ code }) => {
192-              return !!code;

apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts
in fn <anonymous@81:17> L81-88
79-          return index >= 1;
80-        })
81-        .forEach((row) => {

[shortened]
```

## 04:24:53 Result (read_slice)

```
apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts lines 95-140, bytes 2951-4437 of 17627; starts inside method getExchangeRatesByCurrency L59-138; ends inside method hasCurrencyPair L140-147
95	        continue;
	      }
	
	      const lastDateString = dateStrings.reduce((a, b) => {
	        return a > b ? a : b;
100	      }, '');
	
	      let previousExchangeRate =
	        exchangeRatesByCurrency[`${currency}${targetCurrency}`][lastDateString];
	
	      // Start from the most recent date and fill in missing exchange rates
	      // using the latest available rate
	      for (
	        let date = endDate;
	        !isBefore(date, startDate);
110	        date = subDays(resetHours(date), 1)
	      ) {
	        const dateString = format(date, DATE_FORMAT);
	
	        // Check if the exchange rate for the current date is missing
	        if (
	          isNaN(
	            exchangeRatesByCurrency[`${currency}${targetCurrency}`][dateString]
	          )
	        ) {
120	          // If missing, fill with the previous exchange rate
	          exchangeRatesByCurrency[`${currency}${targetCurrency}`][dateString] =
	            previousExchangeRate;
	
	          if (currency === DEFAULT_CURRENCY && isBefore(date, new Date())) {
	            this.logger.error(
	              `No exchange rate has been found for ${currency}${targetCurrency} at ${dateString}`
	            );
	          }
	        } else {
130	          // If available, update the previous exchange ra
[shortened]
```

## 04:25:03 Thinking

I'm checking how Prettier would wrap the nested `Number.isNaN(Number(...))` call around the long exchange-rate lookup on line 116, since that indexed expression is too wide to fit at 14 spaces.

Still working out how Prettier breaks the computed member lookup, since at 14 spaces the line would reach 81 characters and exceed the 80 limit.

I'm still checking how Prettier's fits check treats the rest commands in break mode when deciding whether the computed member lookup stays flat.

Now I'm checking whether Prettier's fits check would keep the computed member lookup flat, or break it at the last bracket instead. I'll look for an existing example of that wrapping pattern in the repo too.

## 04:25:08 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts",
      "search": "    return parseInt(",
      "replace": "    return Number.parseInt("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts",
      "search": "marketPrice: parseFloat(",
      "replace": "marketPrice: Number.parseFloat("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts",
      "search": "weight: parseFloat(",
      "replace": "weight: Number.parseFloat("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts",
      "search": "const close = parseFloat(",
      "replace": "const close = Number.parseFloat("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts",
      "search": "const marketPrice = parseFloat(",
      "replace": "const marketPrice = Number.parseFloat("
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "search": "          isNaN(\n            exchangeRatesByCurrency[`${currency}${targetCurrency}`][dateString]\n          )\n",
      "replace": "          Number.isNaN(\n            Number(\n              exchangeRatesByCurrency[`${currency}${targetCurrency}`][\n                dateString\n              ]\n            )\n          )\n"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "search": "!isNaN(factor)",
      "replace": "!Number.isNaN(factor)",
      "allow_multiple": true
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "search": "if (isNaN(factor))",
      "replace": "if (Number.isNaN(factor))"
    }
  ]
}
```

## 04:25:08 Action (shell)

```
git diff --stat && git diff -U0 | grep '^[+-]'; cat .prettierrc
```

## 04:25:09 Action (grep)

```
{
  "pattern": "\\]\\[$",
  "path": "apps/api/src",
  "context": 2,
  "max_matches": 5
}
```

## 04:25:09 Result (apply_patch)

```
M ghostfolio.service.ts +1 -1 (line 455)
M alpha-vantage.service.ts +1 -1 (line 97)
M financial-modeling-prep.service.ts +1 -1 (line 188)
M google-sheets.service.ts +2 -2 (lines 83, 132)
M exchange-rate-data.service.ts +9 -5 (lines 116-121, 379, 412, 531)
```

## 04:25:09 Result (shell)

```
Exit code: 0
Output:
 .../data-providers/ghostfolio/ghostfolio.service.ts        |  2 +-
 .../data-provider/alpha-vantage/alpha-vantage.service.ts   |  2 +-
 .../financial-modeling-prep.service.ts                     |  2 +-
 .../data-provider/google-sheets/google-sheets.service.ts   |  4 ++--
 .../exchange-rate-data/exchange-rate-data.service.ts       | 14 +++++++++-----
 5 files changed, 14 insertions(+), 10 deletions(-)
--- a/apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts
+++ b/apps/api/src/app/endpoints/data-providers/ghostfolio/ghostfolio.service.ts
-    return parseInt(
+    return Number.parseInt(
--- a/apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts
+++ b/apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts
-            marketPrice: parseFloat(timeSeries['4a. close (USD)'])
+            marketPrice: Number.parseFloat(timeSeries['4a. close (USD)'])
--- a/apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts
+++ b/apps/api/src/services/data-provider/financial-modeling-prep/financial-modeling-prep.service.ts
-                weight: parseFloat(`${weightPercentage}`) / 100
+                weight: Number.parseFloat(`${weightPercentage}`) / 100
--- a/apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts
+++ b/apps/api/src/services/data-provider/google-sheets/google-sheets.service.ts
-          const close = parseFloat(row._rawData[1]);

[shortened]
```

## 04:25:09 Result (grep)

```
3 matches in 3 files (513 files searched)

apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
in method getActivitiesWithMarketPrices L790-934
881-      ) {
882-        lastMarketPrice =
883:          marketSymbolMap[marketPriceDates[indexOfMarketPriceDate]][
884-            assetProfileIdentifier
885-          ];

apps/api/src/services/data-provider/data-provider.service.ts
in fn <anonymous@439:40> L439-456
447-        r[assetProfileIdentifier] ??= {};
448-
449:        r[assetProfileIdentifier][
450-          format(new Date(date), DATE_FORMAT, { in: utc })
451-        ] = {

apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts
116-          Number.isNaN(
117-            Number(
118:              exchangeRatesByCurrency[`${currency}${targetCurrency}`][
119-                dateString
120-              ]
```
