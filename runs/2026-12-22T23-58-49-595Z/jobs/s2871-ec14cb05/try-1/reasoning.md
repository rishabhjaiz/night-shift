# How Tirion worked on apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts, S2871, try 1

Times are in UTC.

## 05:02:27 Action (read_slice)

```
{
  "path": "apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts"
}
```

## 05:02:27 Result (read_slice)

```
apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts lines 1-144, bytes 0-3852 of 3852
1	import { ConfigurationService } from '@ghostfolio/api/services/configuration/configuration.service';
	import {
	  DataProviderInterface,
	  GetAssetProfileParams,
	  GetDividendsParams,
	  GetHistoricalParams,
	  GetQuotesParams,
	  GetSearchParams
	} from '@ghostfolio/api/services/data-provider/interfaces/data-provider.interface';
10	import { DEFAULT_CURRENCY } from '@ghostfolio/common/config';
	import { DATE_FORMAT } from '@ghostfolio/common/helper';
	import {
	  DataProviderHistoricalResponse,
	  DataProviderInfo,
	  DataProviderResponse,
	  LookupResponse
	} from '@ghostfolio/common/interfaces';
	
	import { Injectable, OnModuleInit } from '@nestjs/common';
20	import { DataSource, SymbolProfile } from '@prisma/client';
	import Alphavantage from 'alphavantage';
	import { format, isAfter, isBefore, parse } from 'date-fns';
	
	import { AlphaVantageHistoricalResponse } from './interfaces/interfaces';
	
	@Injectable()
	export class AlphaVantageService
	  implements DataProviderInterface, OnModuleInit
	{
30	  public alphaVantage;
	
	  public constructor(
	    private readonly configurationService: ConfigurationService
	  ) {}
	
	  public onModuleInit() {
	    this.alphaVantage = Alphavantage({
	      key: this.configurationService.get('API_KEY_ALPHA_VANTAGE')
	    });
40	  }
	
	  public canHandle() {
	    return !!this.configurationService.get('API_KEY_ALPHA_VANTAGE');

[shortened]
```

## 05:02:33 Thinking

I'm checking how Prettier would lay out this `for...of` loop, which sorts the entries by date before iterating.

Now I'm checking whether Prettier's member-chain logic keeps the `.sort(...)` call on one line, and concluding that the chain should stay unbroken since it has only two call groups. The outer loop head still breaks at `Object.entries(`, so the sort arguments should fit on the closing line.

## 05:02:34 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts",
      "search": "      ).sort()) {",
      "replace": "      ).sort(([dateA], [dateB]) => dateA.localeCompare(dateB))) {"
    }
  ]
}
```

## 05:02:35 Action (shell)

```
node -e 'const e=[];for(let i=0;i<4000;i++)e.push([new Date(Date.UTC(2015,0,1+(i*1237)%4000)).toISOString().slice(0,10),{x:i}]);const a=JSON.stringify([...e].sort()),b=JSON.stringify([...e].sort(([dateA],[dateB])=>dateA.localeCompare(dateB)));console.log(a===b)'; git diff --stat
```

## 05:02:35 Result (apply_patch)

```
M alpha-vantage.service.ts +1 -1 (line 91)
```

## 05:02:35 Result (shell)

```
Exit code: 0
Output:
true
 .../src/services/data-provider/alpha-vantage/alpha-vantage.service.ts   | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
```
