# How Tirion worked on apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts, S2871, try 1

Times are in UTC.

## 05:39:24 Action (read_slice)

```
{
  "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
  "start_line": 535,
  "end_line": 610
}
```

## 05:39:24 Result (read_slice)

```
apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts lines 535-610, bytes 15536-17600 of 17627; starts inside const errorMessage L533-536; ends inside fn <anonymous@605:11> L605-612
535	            DATE_FORMAT
	          )}. Please complement market data for ${DEFAULT_CURRENCY}${currencyFrom}`;
	
	          if (DEFAULT_CURRENCY !== currencyTo) {
	            errorMessage = `${errorMessage} and ${DEFAULT_CURRENCY}${currencyTo}`;
540	          }
	
	          this.logger.error(`${errorMessage}.`);
	        }
	      }
	    }
	
	    return factors;
	  }
	
550	  private async prepareCurrencies(): Promise<string[]> {
	    let currencies: string[] = [DEFAULT_CURRENCY];
	
	    (
	      await this.prismaService.account.findMany({
	        distinct: ['currency'],
	        orderBy: [{ currency: 'asc' }],
	        select: { currency: true },
	        where: {
	          currency: {
560	            not: null
	          }
	        }
	      })
	    ).forEach(({ currency }) => {
	      if (currency) {
	        currencies.push(currency);
	      }
	    });
	
570	    (
	      await this.prismaService.symbolProfile.findMany({
	        distinct: ['currency'],
	        orderBy: [{ currency: 'asc' }],
	        select: { currency: true }
	      })
	    ).forEach(({ currency }) => {
	      currencies.push(currency);
	    });
	
580	    const customCurrencies =
	      await this.propertyService.getByKey<string[]>(PROPERTY_CURRENCIES);
	
	    if (customCurrencies?.length > 0) {
	      c
[shortened]
```

## 05:39:26 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
      "search": "    return Array.from(new Set(currencies)).filter(Boolean).sort();",
      "replace": "    // Compare by UTF-16 code units (not by locale) to keep a fixed order for\n    // currencies that only differ in case, e.g. GBP and GBp\n    return Array.from(new Set(currencies))\n      .filter(Boolean)\n      .sort((a, b) => {\n        if (a < b) {\n          return -1;\n        }\n\n        if (a > b) {\n          return 1;\n        }\n\n        return 0;\n      });"
    }
  ]
}
```

## 05:39:28 Action (shell)

```
node -e 'const x=["USX","GBp","ZAc","GBP","USD","ILA","ZAR","ILS","EUR"];const s=[...x].sort((a,b)=>{if(a<b){return -1;}if(a>b){return 1;}return 0;});console.log(s.join(),s.join()===[...x].sort().join())'
```

## 05:39:28 Result (apply_patch)

```
M exchange-rate-data.service.ts +15 -1 (lines 597-611)
```

## 05:39:28 Result (shell)

```
Exit code: 0
Output:
EUR,GBP,GBp,ILA,ILS,USD,USX,ZAR,ZAc true
```
