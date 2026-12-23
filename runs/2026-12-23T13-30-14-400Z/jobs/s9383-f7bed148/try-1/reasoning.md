# How Tirion worked on apps/api/src/services/data-provider/data-provider.service.ts, S9383, try 1

Times are in UTC.

## 14:20:24 Action (read_slice)

```
{
  "path": "apps/api/src/services/data-provider/data-provider.service.ts",
  "start_line": 560,
  "end_line": 900
}
```

## 14:20:25 Action (grep)

```
{
  "pattern": "Logger|catch|redisCacheService",
  "path": "apps/api/src/services/data-provider/data-provider.service.ts",
  "context": 3
}
```

## 14:20:25 Action (grep)

```
{
  "pattern": "async set\\(|public set\\(|\\.set\\(",
  "path": "apps/api/src/services/redis-cache",
  "context": 12
}
```

## 14:20:25 Result (read_slice)

```
apps/api/src/services/data-provider/data-provider.service.ts lines 560-900, bytes 16330-26764 of 30540; starts inside method getHistoricalRaw L464-588; ends inside method isPremiumRequired L888-901
560	      for (const { data, dataSource, symbol } of allData) {
	        const currency = DERIVED_CURRENCIES.find(({ rootCurrency }) => {
	          return `${DEFAULT_CURRENCY}${rootCurrency}` === symbol;
	        });
	
	        if (currency) {
	          // Add derived currency
	          result[
	            getAssetProfileIdentifier({
	              dataSource,
570	              symbol: `${DEFAULT_CURRENCY}${currency.currency}`
	            })
	          ] = this.transformHistoricalData({
	            allData,
	            currency: `${DEFAULT_CURRENCY}${currency.rootCurrency}`,
	            factor: currency.factor
	          });
	        }
	
	        result[getAssetProfileIdentifier({ dataSource, symbol })] = data;
580	      }
	    } catch (error) {
	      this.logger.error(error.message);
	
	      throw error;
	    }
	
	    return result;
	  }
	
590	  public async getMarketDataOfMarkets({
	    includeHistoricalData
	  }: {
	    includeHistoricalData: number;
	  }): Promise<MarketDataOfMarketsResponse> {
	    const dataProvider = this.getDataProvider(DataSource.GHOSTFOLIO);
	
	    if (!dataProvider.getMarketDataOfMarkets) {
	      throw new Error(
	        `The data provider (${DataSource.GHOSTFOLIO}) does not support the market data of markets`
600	      );
	    }
	
	    retur
[shortened]
```

## 14:20:25 Result (grep)

```
15 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 30540
scan_start_byte: 0

apps/api/src/services/data-provider/data-provider.service.ts
38-import type { Granularity, UserWithSettings } from '@ghostfolio/common/types';
39-
40-import { utc } from '@date-fns/utc';
41:import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
42-import { DataSource, MarketData, Prisma, SymbolProfile } from '@prisma/client';
43-import { Big } from 'big.js';
44-import { eachDayOfInterval, format, isValid } from 'date-fns';
--
in class DataProviderService L51-1059
49-
50-@Injectable()
51-export class DataProviderService implements OnModuleInit {
52:  private readonly logger = new Logger(DataProviderService.name);
53-
54-  private dataProviderMapping: { [dataProviderName: string]: string } = {};
55-
--
in method constructor L56-64
60-    private readonly marketDataService: MarketDataService,
61-    private readonly prismaService: PrismaService,
62-    private readonly propertyService: PropertyService,
63:    private readonly redisCacheService: RedisCacheService
64-  ) {}
65-
66-  public async onModuleInit() {
--
in method getAssetProfiles L101-162
152-          'No valid asset profiles have been found'
153-        );
154-      }
155:    } catch (error) {
156-      this.logger.error(error.message);
157-
158-      throw error;
--
in method validateActivities L225-370
354-              }
355-            ])
356-          )?.[assetProfileIdentifier];
357:        } 
[shortened]
```

## 14:20:25 Result (grep)

```
4 matches in 2 files (3 files searched)

apps/api/src/services/redis-cache/redis-cache.service.mock.ts
in fn <anonymous@27:7> L27-31
16-    calculationType: PerformanceCalculationType;
17-    filters?: Filter[];
18-    userId: string;
19-  }): string => {
20-    const filtersHash = filters?.length;
21-
22-    return `portfolio-snapshot-${userId}-${calculationType}${filtersHash && filtersHash > 0 ? `-${filtersHash}` : ''}`;
23-  },
24-  reset: () => {
25-    RedisCacheServiceMock.cache.clear();
26-  },
27-  set: (key: string, value: string): Promise<string> => {
28:    RedisCacheServiceMock.cache.set(key, value);
29-
30-    return Promise.resolve(value);
31-  }
32-};

apps/api/src/services/redis-cache/redis-cache.service.ts
in fn <anonymous@91:9> L91-99
80-    return `quote-${getAssetProfileIdentifier({ dataSource, symbol })}`;
81-  }
82-
83-  public async isHealthy() {
84-    const HEALTH_CHECK_TIMEOUT = ms('5 seconds');
85-
86-    const testKey = `__health_check__${randomUUID().replace(/-/g, '')}`;
87-    const testValue = Date.now().toString();
88-
89-    try {
90-      await Promise.race([
91-        (async () => {
92:          await this.set(testKey, testValue, HEALTH_CHECK_TIMEOUT);
93-
94-          const result = await this.get(testKey);
95-
96-          if (result !== testValue) {
97-            throw new Error('Redis health check failed: value mismatch');
98-          }
99-        })(),
100-        new Promise((_, reject) =>
101-          setTimeout(
102-            (
[shortened]
```

## 14:20:29 Thinking

I'm checking whether the async `set` can throw synchronously, and whether test mocks of it return undefined. I'll grep the tests for data-provider usage with `redisCacheService.set`, which I can do alongside the edit. The error could be null, so I'll use `error?.message`. I also need to match the nested prettier formatting, and the `dataSource` string is fine as it is. The repo's style for messages is "Could not ...", which this matches.

## 14:20:33 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/data-provider.service.ts",
      "search": "              this.redisCacheService.set(\n                this.redisCacheService.getQuoteKey({\n                  symbol,\n                  dataSource: DataSource[dataSource]\n                }),\n                JSON.stringify(dataProviderResponse),\n                this.configurationService.get('CACHE_QUOTES_TTL')\n              );\n",
      "replace": "              this.redisCacheService\n                .set(\n                  this.redisCacheService.getQuoteKey({\n                    symbol,\n                    dataSource: DataSource[dataSource]\n                  }),\n                  JSON.stringify(dataProviderResponse),\n                  this.configurationService.get('CACHE_QUOTES_TTL')\n                )\n                .catch((error) => {\n                  this.logger.error(\n                    `Failed to cache the quote for ${symbol} (${dataSource}): ${error?.message}`\n                  );\n                });\n"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/data-provider.service.ts",
      "search": "                  this.redisCacheService.set(\n                    this.redisCacheService.getQuoteKey({\n                      dataSource: DataSource[dataSource],\n                      symbol: `${DEFAULT_CURRENCY}${currency}`\n                    }),\n                    JSON.stringify(derivedDataProviderResponse),\n                    this.configurationService.get('CACHE_QUOTES_TTL')\n                  );\n",
      "replace": "                  this.redisCacheService\n                    .set(\n                      this.redisCacheService.getQuoteKey({\n                        dataSource: DataSource[dataSource],\n                        symbol: `${DEFAULT_CURRENCY}${currency}`\n                      }),\n                      JSON.stringify(derivedDataProviderResponse),\n                      this.configurationService.get('CACHE_QUOTES_TTL')\n                    )\n                    .catch((error) => {\n                      this.logger.error(\n                        `Failed to cache the quote for ${DEFAULT_CURRENCY}${currency} (${dataSource}): ${error?.message}`\n                      );\n                    });\n"
    }
  ]
}
```

## 14:20:34 Action (grep)

```
{
  "pattern": "new DataProviderService\\(|redisCacheService.*set|set: jest",
  "path": "apps/api/src"
}
```

## 14:20:34 Result (apply_patch)

```
M data-provider.service.ts +28 -16 (lines 772-785, 818-831)
```

## 14:20:34 Result (grep)

```
26 matches in 16 files (514 files searched)

apps/api/src/app/endpoints/cache/cache.controller.ts
in method flushCache L18-20
19:    await this.redisCacheService.reset();

apps/api/src/app/endpoints/info/info.service.ts
in method getStatistics L198-270
263:      await this.redisCacheService.set(

apps/api/src/app/endpoints/oauth/oauth-authorize.service.spec.ts
in fn <anonymous@293:21> L293-295
293:        set: jest.fn(async (key: string, value: string) => {

apps/api/src/app/endpoints/oauth/oauth-client.service.spec.ts
in fn <anonymous@28:13> L28-40
34:      set: jest.fn().mockResolvedValue(undefined)
--
in test fetches, validates, applies defaults, and caches client metadata L43-63
58:      expect(redisCacheService.set).toHaveBeenCalledWith(
--
in test throws invalid_client_metadata when document client_id does not match URL L104-116
115:      expect(redisCacheService.set).not.toHaveBeenCalled();

apps/api/src/app/endpoints/oauth/oauth-client.service.ts
in method getClient L24-59
52:    await this.redisCacheService.set(

apps/api/src/app/endpoints/oauth/oauth-flow.spec.ts
in fn <anonymous@175:19> L175-177
175:      set: jest.fn(async (key: string, value: string) => {

apps/api/src/app/endpoints/oauth/oauth-storage.service.spec.ts
in fn <anonymous@49:19> L49-55
49:      set: jest.fn((key: string, value: string, ttl?: number) => {
--
in test stores authorization code keyed by SHA-256 hash with default 5-minute TTL L63-73
68:    expect(redisCacheService.set).toHaveBeenCalledWit
[shortened]
```

## 14:20:36 Thinking

I'm going to check the spec mocks to see how getQuotes is stubbed with set.

## 14:20:36 Action (read_slice)

```
{
  "path": "apps/api/src/services/data-provider/data-provider.service.spec.ts"
}
```

## 14:20:36 Action (grep)

```
{
  "pattern": "getQuotes|RedisCacheServiceMock|redisCacheService",
  "path": "apps/api/src",
  "include": [
    "**/*.spec.ts"
  ]
}
```

## 14:20:36 Result (read_slice)

```
apps/api/src/services/data-provider/data-provider.service.spec.ts lines 1-250, bytes 0-8617 of 8617
1	import { ConfigurationService } from '@ghostfolio/api/services/configuration/configuration.service';
	import { DataProviderInterface } from '@ghostfolio/api/services/data-provider/interfaces/data-provider.interface';
	import { MarketDataService } from '@ghostfolio/api/services/market-data/market-data.service';
	import { PrismaService } from '@ghostfolio/api/services/prisma/prisma.service';
	import { PropertyService } from '@ghostfolio/api/services/property/property.service';
	import { RedisCacheService } from '@ghostfolio/api/services/redis-cache/redis-cache.service';
	import { SubscriptionType } from '@ghostfolio/common/enums';
	import { getAssetProfileIdentifier } from '@ghostfolio/common/helper';
	import type { UserWithSettings } from '@ghostfolio/common/types';
10	
	import { AssetClass, AssetSubClass, DataSource } from '@prisma/client';
	
	import { DataProviderService } from './data-provider.service';
	
	/**
	 * Gives the service with some of the data providers in the order of the
	 * module, so that EOD_HISTORICAL_DATA comes before MANUAL and YAHOO
	 */
	function createDataProviderService(dataProviderMapping?: {
20	  [dataProviderName: string]: string;
	}) {
	  const dataProviderInterfaces = [
	    DataSource.EOD_HISTORICAL_DATA,
	    DataSource.FINANCIAL_MODELING_PREP,
	    DataSource.MANUAL,
	    DataSource.YAHOO
	  ].map((dataSource) => {
	    return {
	      getName:
[shortened]
```

## 14:20:36 Result (grep)

```
140 matches in 42 files, 72 listed (120 files searched)
68 more matches not listed, past about 6000 bytes of listing: apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-liability.spec.ts L11 L39 L49, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-manual-buy-before-first-market-price.spec.ts L11 L37 L47, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-manual-buy-with-market-price-between-chart-dates.spec.ts L11 L39 L49, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-and-sell.spec.ts L11 L37 L47, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-from-two-data-sources.spec.ts L12 L40 L61, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-msft-buy-with-dividend.spec.ts L11 L38 L48, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-no-activities.spec.ts L9 L36 L46, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell-partially.spec.ts L10 L37 L47, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-novn-buy-and-sell.spec.ts L10 L37 L47, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-stock-split.spec.ts L12 L41 L51, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-valuable.spec.ts L11 L39 L49 L147, apps/api/src/app/portfolio/calculator/roai/portfolio-calculator.spec.ts L13 L40 L72, apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-baln-buy-and-buy.spec.ts L10 L37 L47, apps/api
[shortened]
```
