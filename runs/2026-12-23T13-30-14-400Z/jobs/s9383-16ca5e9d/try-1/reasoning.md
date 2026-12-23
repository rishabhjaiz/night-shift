# How Tirion worked on apps/api/src/services/activities/activities.service.ts, S9383, try 1

Times are in UTC.

## 13:38:49 Action (grep)

```
{
  "path": "apps/api/src/services/activities/activities.service.ts",
  "pattern": "Logger|addJobToQueue|gatherSymbols|@nestjs/common|\\.catch\\(|constructor\\(|^export class"
}
```

## 13:38:50 Action (read_slice)

```
{
  "requests": [
    {
      "path": "apps/api/src/services/activities/activities.service.ts",
      "start_line": 1,
      "end_line": 300
    },
    {
      "path": "apps/api/src/services/activities/activities.service.ts",
      "start_line": 925,
      "end_line": 1070
    }
  ]
}
```

## 13:38:51 Action (grep)

```
{
  "path": "apps/api/src/services",
  "pattern": "(async|public) (addJobToQueue|gatherSymbols)\\(|Logger\\.error\\(",
  "context": 4
}
```

## 13:38:51 Result (grep)

```
5 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 36016
scan_start_byte: 0

apps/api/src/services/activities/activities.service.ts
51:import { Injectable } from '@nestjs/common';
--
in class ActivitiesService L68-1289
68:export class ActivitiesService {
69:  public constructor(
--
in method createActivity L172-376
268:      this.dataGatheringService.addJobToQueue({
--
in method updateActivity L946-1089
1024:          this.dataGatheringService.gatherSymbols({
```

## 13:38:51 Result (read_slice)

```
apps/api/src/services/activities/activities.service.ts lines 1-300, bytes 0-9805 of 36016; ends inside method createActivity L172-376
1	import { AssetProfileChangedEvent } from '@ghostfolio/api/events/asset-profile-changed.event';
	import { PortfolioChangedEvent } from '@ghostfolio/api/events/portfolio-changed.event';
	import { WHERE_ACCOUNT_NOT_EXCLUDED } from '@ghostfolio/api/helper/account.helper';
	import {
	  getTagsWithDraftTag,
	  isActivityInFuture,
	  isDraftTagToBeAssigned,
	  WHERE_ACTIVITY_NOT_DRAFT
	} from '@ghostfolio/api/helper/activity.helper';
10	import { LogPerformance } from '@ghostfolio/api/interceptors/performance-logging/performance-logging.interceptor';
	import { AccountBalanceService } from '@ghostfolio/api/services/account-balance/account-balance.service';
	import { AccountService } from '@ghostfolio/api/services/account/account.service';
	import { CashDetails } from '@ghostfolio/api/services/account/interfaces/cash-details.interface';
	import { adjustActivityBySplits } from '@ghostfolio/api/services/asset-profile-split/asset-profile-split.helper';
	import { AssetProfileSplitService } from '@ghostfolio/api/services/asset-profile-split/asset-profile-split.service';
	import { BenchmarkService } from '@ghostfolio/api/services/benchmark/benchmark.service';
	import { DataProviderService } from '@ghostfolio/api/services/data-provider/data-provider.service';
	import { ExchangeRateDataService } from '@ghostfolio/api/services/exchange-rate-data/exchange-rate-d
[shortened]
```

## 13:38:51 Result (grep)

```
3 matches in 2 files (137 files searched)

apps/api/src/services/queues/data-gathering/data-gathering.service.ts
in method addJobToQueue L64-74
60-    private readonly propertyService: PropertyService,
61-    private readonly symbolProfileService: SymbolProfileService
62-  ) {}
63-
64:  public async addJobToQueue({
65-    data,
66-    name,
67-    opts
68-  }: {
--
in method gatherSymbols L386-419
382-
383-    return undefined;
384-  }
385-
386:  public async gatherSymbols({
387-    dataGatheringItems,
388-    force = false,
389-    priority,
390-    removeOnComplete = GATHER_HISTORICAL_MARKET_DATA_PROCESS_JOB_OPTIONS.removeOnComplete

apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.service.ts
in method addJobToQueue L18-33
14-    @InjectQueue(PORTFOLIO_SNAPSHOT_COMPUTATION_QUEUE)
15-    private readonly portfolioSnapshotQueue: Queue
16-  ) {}
17-
18:  public async addJobToQueue({
19-    data,
20-    name,
21-    opts
22-  }: {
```

## 13:38:55 Thinking

I'm going to check how the logger is used elsewhere in the repo first. Inside the catch block, the callback captures `data.SymbolProfile.connect...`, which loses its narrowing, so I'm considering destructuring those values into consts before the closure.

I still need to look up how the logger is used across the repo before deciding on the capture approach.

## 13:38:55 Action (grep)

```
{
  "path": "apps/api/src",
  "pattern": "new Logger\\(|[lL]ogger\\.error\\(",
  "context": 3,
  "max_matches": 40
}
```

## 13:38:56 Action (read_slice)

```
{
  "path": "apps/api/src/services/queues/data-gathering/data-gathering.service.ts",
  "start_line": 40,
  "end_line": 90
}
```

## 13:38:56 Action (read_slice)

```
{
  "path": "apps/api/src/services/queues/data-gathering/data-gathering.service.ts",
  "start_line": 384,
  "end_line": 422
}
```

## 13:38:57 Action (grep)

```
{
  "path": "apps/api/src",
  "pattern": "new ActivitiesService\\(|(gatherSymbols|addJobToQueue): "
}
```

## 13:38:57 Result (grep)

```
at least 55 matches in 25 files, 34 listed (294 files searched); truncated (max_matches)
context lines around the first 20 matches only
6 more matches not listed, past about 6000 bytes of listing: apps/api/src/app/endpoints/health/health.controller.ts L34 L78, apps/api/src/app/endpoints/import/import.controller.ts L34 L74, apps/api/src/app/endpoints/oauth/oauth-authorize.service.ts L33, apps/api/src/app/endpoints/oauth/oauth-token.service.ts L46; offset=34 lists them, grep with path=<file> lists one file's
15 more matches past max_matches (40), counted by file: apps/api/src/app/endpoints/subscription/subscription.controller.ts 2, apps/api/src/app/endpoints/watchlist/watchlist.service.ts 2, apps/api/src/app/portfolio/calculator/portfolio-calculator.ts 1, apps/api/src/app/portfolio/portfolio.service.ts 1, apps/api/src/events/asset-profile-changed.listener.ts 1, apps/api/src/events/portfolio-changed.listener.ts 2, apps/api/src/filters/mcp-tool-exception.filter.ts 2, apps/api/src/filters/portfolio-snapshot-computation-exception.filter.ts 2, apps/api/src/guards/custom-throttler.guard.ts 2; the count stopped short, so files past these may hold more; offset=40 lists them, grep with path=<file> lists one file's
next_offset: 34
truncated_hint: the listing stopped at its byte budget (about 6000 bytes) and the matches after it up to max_matches are counted by file in unlisted; the matches after that are counted by file in past_max_matches as far as the count reached, so files past those
[shortened]
```

## 13:38:57 Result (read_slice)

```
apps/api/src/services/queues/data-gathering/data-gathering.service.ts lines 40-90, bytes 1724-3163 of 17963; ends inside method gatherAssetProfiles L82-212
40	  subDays,
	  subMilliseconds,
	  subYears
	} from 'date-fns';
	import { isEmpty } from 'lodash-es';
	import ms, { StringValue } from 'ms';
	
	@Injectable()
	export class DataGatheringService {
	  private readonly logger = new Logger(DataGatheringService.name);
50	
	  public constructor(
	    @Inject('DataEnhancers')
	    private readonly dataEnhancers: DataEnhancerInterface[],
	    @InjectQueue(DATA_GATHERING_QUEUE)
	    private readonly dataGatheringQueue: Queue,
	    private readonly dataProviderService: DataProviderService,
	    private readonly exchangeRateDataService: ExchangeRateDataService,
	    private readonly marketDataService: MarketDataService,
	    private readonly prismaService: PrismaService,
60	    private readonly propertyService: PropertyService,
	    private readonly symbolProfileService: SymbolProfileService
	  ) {}
	
	  public async addJobToQueue({
	    data,
	    name,
	    opts
	  }: {
	    data: any;
70	    name: string;
	    opts?: JobOptions;
	  }) {
	    return this.dataGatheringQueue.add(name, data, opts);
	  }
	
	  public async addJobsToQueue(
	    jobs: { data: any; name: string; opts?: JobOptions }[]
	  ) {
	    return this.dataGatheringQueue.addBulk(jobs);
80	  }
	
	  public async gatherAssetProfiles(
	    aAssetProfileIdentifiers?: AssetProfileIdentifier[]
	  ) {
	    let assetProfileId
[shortened]
```

## 13:38:57 Result (read_slice)

```
apps/api/src/services/queues/data-gathering/data-gathering.service.ts lines 381-425, bytes 10937-12177 of 17963; starts inside method gatherSymbolForDate L337-384; ends inside class DataGatheringService L48-635
381	    }
	
	    return undefined;
	  }
	
	  public async gatherSymbols({
	    dataGatheringItems,
	    force = false,
	    priority,
390	    removeOnComplete = GATHER_HISTORICAL_MARKET_DATA_PROCESS_JOB_OPTIONS.removeOnComplete
	  }: {
	    dataGatheringItems: DataGatheringItem[];
	    force?: boolean;
	    priority: number;
	    removeOnComplete?: JobOptions['removeOnComplete'];
	  }): Promise<Job[]> {
	    return this.addJobsToQueue(
	      dataGatheringItems.map(({ dataSource, date, symbol }) => {
	        return {
400	          data: {
	            dataSource,
	            date,
	            force,
	            symbol
	          },
	          name: GATHER_HISTORICAL_MARKET_DATA_PROCESS_JOB_NAME,
	          opts: {
	            ...GATHER_HISTORICAL_MARKET_DATA_PROCESS_JOB_OPTIONS,
	            priority,
410	            removeOnComplete,
	            jobId: `${getAssetProfileIdentifier({
	              dataSource,
	              symbol
	            })}-${date ? format(date, DATE_FORMAT, { in: utc }) : ''}`
	          }
	        };
	      })
	    );
	  }
420	
	  /**
	   * Returns active asset profile identifiers
	   *
	   * @param {StringValue} maxAge - Optional. Specifies the maximum allowed age
	   * of a profile’s last update timestamp. Only asset profiles consider
[shortened]
```

## 13:38:57 Result (grep)

```
9 matches in 6 files (514 files searched)

apps/api/src/app/portfolio/calculator/roai/portfolio-calculator-cash.spec.ts
in fn <anonymous@89:13> L89-159
136:    activitiesService = new ActivitiesService(

apps/api/src/app/portfolio/calculator/roi/portfolio-calculator-cash.spec.ts
in fn <anonymous@90:13> L90-160
137:    activitiesService = new ActivitiesService(

apps/api/src/app/portfolio/portfolio.service.spec.ts
in fn <anonymous@71:13> L71-169
104:    activitiesService = new ActivitiesService(

apps/api/src/services/activities/activities.service.spec.ts
in const service L230-242
233:          addJobToQueue: jest.fn()
--
in const service L298-308
300:          addJobToQueue: jest.fn()
--
in const service L943-967
945:          gatherSymbols: jest.fn()
--
in fn createActivitiesService L1000-1041
1027:  return new ActivitiesService(

apps/api/src/services/import/import.service.spec.ts
in test ImportService L33-575
36:  let gatherSymbols: jest.Mock;

apps/api/src/services/queues/portfolio-snapshot/portfolio-snapshot.service.mock.ts
in fn <anonymous@11:17> L11-39
11:  addJobToQueue: ({
```

## 13:38:59 Thinking

The spec mocks return undefined, so calling `.catch` on them would throw a TypeError. I need to check whether those tests actually reach that call, and I can't change the spec to work around it.

## 13:39:00 Action (read_slice)

```
{
  "path": "apps/api/src/services/activities/activities.service.spec.ts",
  "start_line": 195,
  "end_line": 400
}
```

## 13:39:01 Action (read_slice)

```
{
  "path": "apps/api/src/services/activities/activities.service.spec.ts",
  "start_line": 900,
  "end_line": 1042
}
```

## 13:39:01 Action (grep)

```
{
  "path": "apps/api/src/services/activities/activities.service.spec.ts",
  "pattern": "dataGatheringService|updateActivity\\(|createActivity\\(|dataSource: |gatherSymbols|addJobToQueue"
}
```

## 13:39:01 Result (read_slice)

```
apps/api/src/services/activities/activities.service.spec.ts lines 195-400, bytes 7262-13498 of 34714; starts inside test stores the currency if it is not the currency of a new asset profile of a data … L194-198; ends inside const assetProfile L400-406
195	      const data = await getCreatedActivityData({ currency: 'EUR' });
	
	      expect(data.currency).toBe('EUR');
	    });
	
200	    it('compares the currency with the asset profile which the activity connects to', async () => {
	      const data = await getCreatedActivityData({
	        currency: 'USD',
	        findUnique: jest.fn(({ where }: Prisma.SymbolProfileFindUniqueArgs) => {
	          return where.dataSource_symbol?.dataSource === DataSource.MANUAL
	            ? null
	            : { currency: 'EUR' };
	        }),
	        type: ActivityType.FEE
	      });
210	
	      expect(data).not.toHaveProperty('currency');
	    });
	
	    it('rejects creating an activity before saving it when updateAccountBalance fails due to a missing exchange rate', async () => {
	      const createOrder = jest.fn();
	      const realAccountService = new AccountService(
	        {} as AccountBalanceService,
	        {} as EventEmitter2,
	        {} as ExchangeRateDataService,
220	        {} as PrismaService,
	        {} as TagService
	      );
	
	      jest
	        .spyOn(realAccountService, 'calculateAccountBalanceUpdate')
	        .mockRejectedValue(
	          new BadRequestException('No exchange rate has been found for USDIDR')
	   
[shortened]
```

## 13:39:01 Result (read_slice)

```
apps/api/src/services/activities/activities.service.spec.ts lines 900-1042, bytes 29155-33491 of 34714; starts inside fn <anonymous@899:6> L899-908
900	        const data = await getUpdatedActivityData({
	          currency,
	          dataSource,
	          symbol,
	          userId: 'user-id'
	        });
	
	        expect(data.currency).toBeNull();
	      }
	    );
910	
	    it.each([
	      { currency: 'EUR', dataSource: DataSource.MANUAL, symbol: 'GF_GOLD' },
	      { currency: 'USD', dataSource: DataSource.YAHOO, symbol: 'AAPL' }
	    ])(
	      'keeps the currency if it is not the currency of the asset profile ($dataSource)',
	      async ({ currency, dataSource, symbol }) => {
	        const data = await getUpdatedActivityData({
	          currency,
	          dataSource,
920	          symbol,
	          userId: 'user-id'
	        });
	
	        expect(data.currency).toBe(currency);
	      }
	    );
	
	    async function getUpdatedActivityData({
	      currency,
930	      dataSource = DataSource.MANUAL,
	      symbol = 'GF_GOLD',
	      type = ActivityType.BUY,
	      userId
	    }: {
	      currency?: string;
	      dataSource?: DataSource;
	      symbol?: string;
	      type?: ActivityType;
	      userId: string | null;
940	    }) {
	      const update = jest.fn().mockResolvedValue({ userId: 'user-id' });
	
	      const service = createActivitiesService({
	        dataGatheringService: {
	          gatherSymbols: jest.fn()
	        } as unknown as DataGatheringServi
[shortened]
```

## 13:39:01 Result (grep)

```
56 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 34714
scan_start_byte: 0

apps/api/src/services/activities/activities.service.spec.ts
in test retains the completed asset profile job for the duration of the cooldown L88-148
89:      const addJobToQueue = jest.fn();
--
in const service L91-110
92:        dataGatheringService: {
93:          addJobToQueue
--
101:                dataSource: DataSource.YAHOO,
--
in test retains the completed asset profile job for the duration of the cooldown L88-148
112:      await service.createActivity({
--
121:              dataSource: DataSource.YAHOO,
--
126:                dataSource: DataSource.YAHOO,
--
138:      expect(addJobToQueue).toHaveBeenCalledWith(
--
in const data L169-172
171:        dataSource: DataSource.MANUAL
--
in const data L178-183
181:        dataSource: DataSource.MANUAL,
--
in const service L230-242
232:        dataGatheringService: {
233:          addJobToQueue: jest.fn()
--
in test rejects creating an activity before saving it when updateAccountBalance fails d… L214-274
245:        service.createActivity({
--
254:                dataSource: DataSource.YAHOO,
--
259:                  dataSource: DataSource.YAHOO,
--
in const service L298-308
299:        dataGatheringService: {
300:          addJobToQueue: jest.fn()
--
in fn getCreatedActivityData L276-328
310:      await service.createActivity({
--
in fn getCreatedAssetProfile L330-391
357:      await service.createActivity({
--
364:          
[shortened]
```

## 13:39:08 Thinking

I'm weighing how to handle the mocks that return undefined, since a direct `.catch` would break on them. Wrapping the call in `Promise.resolve(...)` looks like the most robust option, and it should keep the original ordering and still end in `.catch` for the linter.

Next I'm checking the remaining points: `Error.stack` is a style matter, and the error type in the catch callback is `any`. For the narrowing, I'll use a const destructure of the `dataSource` and `symbol` fields, since `getAssetProfileIdentifier` takes those two. The `DataSource` type is already fine for the create path, and I'll keep the diff minimal by doing the destructure inside the existing `if` block.

## 13:39:16 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/activities/activities.service.ts",
      "search": "import { Injectable } from '@nestjs/common';",
      "replace": "import { Injectable, Logger } from '@nestjs/common';"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/activities/activities.service.ts",
      "search": "export class ActivitiesService {\n",
      "replace": "export class ActivitiesService {\n  private readonly logger = new Logger(ActivitiesService.name);\n\n"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/activities/activities.service.ts",
      "search": "      this.dataGatheringService.addJobToQueue({\n        data: {\n          dataSource: connectOrCreateSymbolProfile.create.dataSource,\n          symbol: connectOrCreateSymbolProfile.create.symbol\n        },\n        name: GATHER_ASSET_PROFILE_PROCESS_JOB_NAME,\n        opts: {\n          ...GATHER_ASSET_PROFILE_PROCESS_JOB_OPTIONS,\n          jobId: getAssetProfileIdentifier({\n            dataSource: connectOrCreateSymbolProfile.create.dataSource,\n            symbol: connectOrCreateSymbolProfile.create.symbol\n          }),\n          priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH,\n          removeOnComplete: {\n            age: GATHER_ASSET_PROFILE_COOLDOWN_IN_MS / 1000\n          }\n        }\n      });\n",
      "replace": "      const { dataSource, symbol } = connectOrCreateSymbolProfile.create;\n\n      // Add the job in the background, a failure must not affect the request\n      Promise.resolve(\n        this.dataGatheringService.addJobToQueue({\n          data: {\n            dataSource,\n            symbol\n          },\n          name: GATHER_ASSET_PROFILE_PROCESS_JOB_NAME,\n          opts: {\n            ...GATHER_ASSET_PROFILE_PROCESS_JOB_OPTIONS,\n            jobId: getAssetProfileIdentifier({ dataSource, symbol }),\n            priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH,\n            removeOnComplete: {\n              age: GATHER_ASSET_PROFILE_COOLDOWN_IN_MS / 1000\n            }\n          }\n        })\n      ).catch((error) => {\n        this.logger.error(\n          `Could not add the job to gather the asset profile ${symbol} (${dataSource}) to the queue`,\n          error?.stack ?? error\n        );\n      });\n"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/activities/activities.service.ts",
      "search": "          // Gather symbol data of order in the background, if the date is not in\n          // the future\n          this.dataGatheringService.gatherSymbols({\n            dataGatheringItems: [\n              {\n                dataSource:\n                  data.SymbolProfile.connect.dataSource_symbol.dataSource,\n                date: data.date as Date,\n                symbol: data.SymbolProfile.connect.dataSource_symbol.symbol\n              }\n            ],\n            priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH\n          });\n",
      "replace": "          const { dataSource, symbol } =\n            data.SymbolProfile.connect.dataSource_symbol;\n\n          // Gather symbol data of order in the background, if the date is not in\n          // the future\n          Promise.resolve(\n            this.dataGatheringService.gatherSymbols({\n              dataGatheringItems: [\n                {\n                  dataSource,\n                  symbol,\n                  date: data.date as Date\n                }\n              ],\n              priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH\n            })\n          ).catch((error) => {\n            this.logger.error(\n              `Could not gather the symbol data of ${symbol} (${dataSource})`,\n              error?.stack ?? error\n            );\n          });\n"
    }
  ]
}
```

## 13:39:16 Action (shell)

```
git diff --stat && git status --short
```

## 13:39:16 Result (apply_patch)

```
M activities.service.ts +45 -27 (lines 51, 69-70, 270-286, 288-293, 1031-1033, 1036-1051)
```

## 13:39:16 Result (shell)

```
Exit code: 0
Output:
 .../src/services/activities/activities.service.ts  | 72 ++++++++++++++--------
 1 file changed, 45 insertions(+), 27 deletions(-)
 M apps/api/src/services/activities/activities.service.ts
```
