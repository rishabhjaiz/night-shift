# How Tirion worked on apps/api/src/app/app.controller.ts, S7059, try 1

Times are in UTC.

## 00:25:37 Action (read_slice)

```
{
  "path": "apps/api/src/app/app.controller.ts"
}
```

## 00:25:37 Action (grep)

```
{
  "pattern": "AppController|implements OnModuleInit|onModuleInit\\(",
  "path": "apps/api/src"
}
```

## 00:25:38 Action (grep)

```
{
  "pattern": "initialize\\(",
  "path": "apps/api/src",
  "context": 6
}
```

## 00:25:38 Result (read_slice)

```
apps/api/src/app/app.controller.ts lines 1-18, bytes 0-447 of 447
1	import { ExchangeRateDataService } from '@ghostfolio/api/services/exchange-rate-data/exchange-rate-data.service';
	
	import { Controller } from '@nestjs/common';
	
	@Controller()
	export class AppController {
	  public constructor(
	    private readonly exchangeRateDataService: ExchangeRateDataService
	  ) {
10	    this.initialize();
	  }
	
	  private async initialize() {
	    try {
	      await this.exchangeRateDataService.initialize();
	    } catch {}
	  }
	}
```

## 00:25:38 Result (grep)

```
32 matches in 17 files (513 files searched)
graph_augment_status: graph_not_ready
graph_enrichment_pending: the code index must check the workspace before its answers can be trusted, so this call returned without the index's extra subtype declarations; every returned grep match is valid exactly as it stands, and an identical call after the next index tool call may carry them

apps/api/src/app/app.controller.ts
in class AppController L6-18
6:export class AppController {

apps/api/src/app/app.module.ts
38:import { AppController } from './app.controller';
--
73:  controllers: [AppController],

apps/api/src/app/endpoints/assets/assets.controller.ts
in class AssetsController L18-49
18:export class AssetsController implements OnModuleInit {
--
in method onModuleInit L25-32
25:  public onModuleInit() {

apps/api/src/middlewares/html-template.middleware.spec.ts
in fn getResponseBody L61-85
74:  i18nService.onModuleInit();

apps/api/src/services/cryptocurrency/cryptocurrency.service.ts
in class CryptocurrencyService L13-39
13:export class CryptocurrencyService implements OnModuleInit {
--
in method onModuleInit L18-29
18:  public async onModuleInit() {

apps/api/src/services/data-provider/alpha-vantage/alpha-vantage.service.ts
in method onModuleInit L36-40
36:  public onModuleInit() {

apps/api/src/services/data-provider/coingecko/coingecko.service.ts
in method onModuleInit L43-57
43:  public onModuleInit() {

apps/api/src/services/data-provider/data-provider.service.spec.ts
in test g
[shortened]
```

## 00:25:38 Result (grep)

```
10 matches in 6 files (513 files searched)

apps/api/src/app/app.controller.ts
in class AppController L6-18
4-
5-@Controller()
6-export class AppController {
7-  public constructor(
8-    private readonly exchangeRateDataService: ExchangeRateDataService
9-  ) {
10:    this.initialize();
11-  }
12-
13:  private async initialize() {
14-    try {
15:      await this.exchangeRateDataService.initialize();
16-    } catch {}
17-  }
18-}

apps/api/src/app/endpoints/admin/admin.service.ts
in method putSetting L87-108
98-      });
99-    }
100-
101-    if (key === PROPERTY_IS_READ_ONLY_MODE && value === 'true') {
102-      await this.putSetting(PROPERTY_IS_USER_SIGNUP_ENABLED, 'false');
103-    } else if (key === PROPERTY_CURRENCIES) {
104:      await this.exchangeRateDataService.initialize();
105-    }
106-
107-    return response;
108-  }
109-}

apps/api/src/app/endpoints/asset-profiles/asset-profiles.service.ts
in method deleteProfileData L157-223
203-
204-      await this.propertyService.put({
205-        key: PROPERTY_CURRENCIES,
206-        value: JSON.stringify(updatedCustomCurrencies)
207-      });
208-
209:      await this.exchangeRateDataService.initialize();
210-    } else {
211-      // A currency pair has market data, but no asset profile, hence the
212-      // asset profile is deleted with deleteMany(), which does not throw if
213-      // no record exists
214-      await this.prismaService.$transaction([
215-        this.prismaService.marketData.deleteMany({

apps/api/s
[shortened]
```

## 00:25:41 Thinking

I'm checking whether other onModuleInit hooks rely on this one, like the twitter-bot. They don't. If an earlier hook fails, this one never runs, but startup fails in that case anyway, so that's fine. On the lint side, the existing call already had the same unawaited pattern, so I'll keep it as is and leave out `void`.

## 00:25:42 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/app.controller.ts",
      "search": "import { Controller } from",
      "replace": "import { Controller, OnModuleInit } from"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/app.controller.ts",
      "search": "export class AppController {",
      "replace": "export class AppController implements OnModuleInit {"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/app.controller.ts",
      "search": "  ) {\n    this.initialize();\n  }",
      "replace": "  ) {}\n\n  public onModuleInit() {\n    this.initialize();\n  }"
    }
  ]
}
```

## 00:25:42 Action (read_slice)

```
{
  "path": "apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts",
  "start_line": 1,
  "end_line": 260
}
```

## 00:25:43 Action (read_slice)

```
{
  "path": "apps/api/src/services/data-provider/data-provider.service.ts",
  "start_line": 50,
  "end_line": 100
}
```

## 00:25:43 Result (apply_patch)

```
M app.controller.ts +5 -3 (lines 3, 6, 9-11)
```

## 00:25:43 Result (read_slice)

```
apps/api/src/services/exchange-rate-data/exchange-rate-data.service.ts lines 1-260, bytes 0-7868 of 17627; ends inside method toCurrency L258-279
1	import { LogPerformance } from '@ghostfolio/api/interceptors/performance-logging/performance-logging.interceptor';
	import { DataProviderService } from '@ghostfolio/api/services/data-provider/data-provider.service';
	import { DataGatheringItem } from '@ghostfolio/api/services/interfaces/interfaces';
	import { MarketDataService } from '@ghostfolio/api/services/market-data/market-data.service';
	import { PrismaService } from '@ghostfolio/api/services/prisma/prisma.service';
	import { PropertyService } from '@ghostfolio/api/services/property/property.service';
	import {
	  DEFAULT_CURRENCY,
	  DERIVED_CURRENCIES,
10	  PROPERTY_CURRENCIES
	} from '@ghostfolio/common/config';
	import {
	  DATE_FORMAT,
	  getAssetProfileIdentifier,
	  getStartOfUtcDateOfYesterday,
	  resetHours
	} from '@ghostfolio/common/helper';
	import { DataProviderHistoricalResponse } from '@ghostfolio/common/interfaces';
	
20	import { utc } from '@date-fns/utc';
	import { Injectable, Logger } from '@nestjs/common';
	import {
	  eachDayOfInterval,
	  format,
	  isBefore,
	  isToday,
	  subDays
	} from 'date-fns';
	import { isNumber } from 'lodash-es';
30	import ms from 'ms';
	
	import { ExchangeRatesByCurrency } from './interfaces/exchange-rate-data.interface';
	
	@Injectable()
	export class ExchangeRateDataService {
	  private readonly logger = new Logger(Exchange
[shortened]
```

## 00:25:43 Result (read_slice)

```
apps/api/src/services/data-provider/data-provider.service.ts lines 50-100, bytes 2135-3532 of 30540; ends inside class DataProviderService L51-1059
50	@Injectable()
	export class DataProviderService implements OnModuleInit {
	  private readonly logger = new Logger(DataProviderService.name);
	
	  private dataProviderMapping: { [dataProviderName: string]: string } = {};
	
	  public constructor(
	    private readonly configurationService: ConfigurationService,
	    @Inject('DataProviderInterfaces')
	    private readonly dataProviderInterfaces: DataProviderInterface[],
60	    private readonly marketDataService: MarketDataService,
	    private readonly prismaService: PrismaService,
	    private readonly propertyService: PropertyService,
	    private readonly redisCacheService: RedisCacheService
	  ) {}
	
	  public async onModuleInit() {
	    this.dataProviderMapping =
	      (await this.propertyService.getByKey<{
	        [dataProviderName: string]: string;
70	      }>(PROPERTY_DATA_SOURCE_MAPPING)) ?? {};
	  }
	
	  public async checkQuote(dataSource: DataSource) {
	    const dataProvider = this.getDataProvider(dataSource);
	    const symbol = dataProvider.getTestSymbol();
	
	    if (!symbol) {
	      return false;
	    }
80	
	    const quotes = await this.getQuotes({
	      items: [
	        {
	          dataSource,
	          symbol
	        }
	      ],
	      requestTimeout: ms('30 seconds'),
	      useCache: false
90	    });
	
	    if (
	      quotes[getAssetProfileIdentifier(
[shortened]
```

## 00:25:48 Thinking

The preview and dev parts don't matter here, since the createApplicationContext references aren't relevant. The patch is simple enough syntactically, so I'm done.
