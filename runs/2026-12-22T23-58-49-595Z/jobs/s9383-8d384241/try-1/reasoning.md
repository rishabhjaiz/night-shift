# How Tirion worked on apps/api/src/app/endpoints/activities/activities.controller.ts, S9383, try 1

Times are in UTC.

## 06:58:07 Action (read_slice)

```
{
  "path": "apps/api/src/app/endpoints/activities/activities.controller.ts"
}
```

## 06:58:07 Action (grep)

```
{
  "pattern": "gatherSymbols\\(|Logger\\.error\\(",
  "path": "apps/api/src",
  "context": 4
}
```

## 06:58:07 Result (read_slice)

```
apps/api/src/app/endpoints/activities/activities.controller.ts lines 1-466, bytes 0-13459 of 13459
1	import { HasPermission } from '@ghostfolio/api/decorators/has-permission.decorator';
	import { Impersonation } from '@ghostfolio/api/decorators/impersonation.decorator';
	import { RequiresScope } from '@ghostfolio/api/decorators/requires-scope.decorator';
	import { isActivityInFuture } from '@ghostfolio/api/helper/activity.helper';
	import { isDataGatheringSupported } from '@ghostfolio/api/helper/data-source.helper';
	import { RedactValuesInResponseInterceptor } from '@ghostfolio/api/interceptors/redact-values-in-response/redact-values-in-response.interceptor';
	import { TransformDataSourceInRequestInterceptor } from '@ghostfolio/api/interceptors/transform-data-source-in-request/transform-data-source-in-request.interceptor';
	import { TransformDataSourceInResponseInterceptor } from '@ghostfolio/api/interceptors/transform-data-source-in-response/transform-data-source-in-response.interceptor';
	import { ActivitiesService } from '@ghostfolio/api/services/activities/activities.service';
10	import { ApiService } from '@ghostfolio/api/services/api/api.service';
	import { DataProviderService } from '@ghostfolio/api/services/data-provider/data-provider.service';
	import { DataGatheringService } from '@ghostfolio/api/services/queues/data-gathering/data-gathering.service';
	import { SymbolProfileService } from '@ghostfolio/api/services/symbol-profile/symbol-profile.service';
	import { g
[shortened]
```

## 06:58:07 Result (grep)

```
10 matches in 5 files (513 files searched)

apps/api/src/app/endpoints/activities/activities.controller.ts
in method createActivity L225-308
284-      !isActivityInFuture({ date: activity.date })
285-    ) {
286-      // Gather symbol data in the background, if the asset profile supports
287-      // data gathering and the date is not in the future
288:      this.dataGatheringService.gatherSymbols({
289-        dataGatheringItems: [
290-          {
291-            dataSource: activity.SymbolProfile.dataSource,
292-            date: activity.date,

apps/api/src/services/activities/activities.service.ts
in method updateActivity L946-1089
1020-          data.SymbolProfile.connect.dataSource_symbol
1021-        ) {
1022-          // Gather symbol data of order in the background, if the date is not in
1023-          // the future
1024:          this.dataGatheringService.gatherSymbols({
1025-            dataGatheringItems: [
1026-              {
1027-                dataSource:
1028-                  data.SymbolProfile.connect.dataSource_symbol.dataSource,

apps/api/src/services/import/import.service.ts
in method import L222-1089
1072-          symbol: assetProfile.symbol
1073-        });
1074-      });
1075-
1076:      this.dataGatheringService.gatherSymbols({
1077-        dataGatheringItems: uniqueActivities.map(({ assetProfile, date }) => {
1078-          return {
1079-            date,
1080-            dataSource: assetProfile.dataSource,

apps/api/src/services/queues/data-gath
[shortened]
```

## 06:58:10 Thinking

I need to figure out the logger convention here, so I'll grep the repo for how "Logger" is used.

## 06:58:10 Action (grep)

```
{
  "pattern": "new Logger\\(|[lL]ogger\\.error\\(|Logger\\.(warn|log)\\(",
  "path": "apps/api/src/app",
  "context": 1,
  "max_matches": 50
}
```

## 06:58:11 Action (read_slice)

```
{
  "path": "apps/api/src/services/queues/data-gathering/data-gathering.service.ts",
  "start_line": 384,
  "end_line": 422
}
```

## 06:58:11 Result (grep)

```
47 matches in 21 files (260 files searched)
context lines around the first 20 matches only

apps/api/src/app/endpoints/admin/admin.controller.ts
in class AdminController L51-271
51-export class AdminController {
52:  private readonly logger = new Logger(AdminController.name);
53-
--
in method testMarketData L234-258
253-    } catch (error) {
254:      this.logger.error(error);
255-

apps/api/src/app/endpoints/ai/ai.controller.ts
in class AiController L60-211
60-export class AiController {
61:  private readonly logger = new Logger(AiController.name);
62-

apps/api/src/app/endpoints/ai/ai.service.ts
in class AiService L65-840
67-
68:  private readonly logger = new Logger(AiService.name);
69-

apps/api/src/app/endpoints/asset-profiles/asset-profiles.service.ts
in class AssetProfilesService L59-1153
59-export class AssetProfilesService {
60:  private readonly logger = new Logger(AssetProfilesService.name);
61-
--
in fn <anonymous@290:13> L290-295
290-      .catch((error) => {
291:        this.logger.error(
292-          `Could not emit the portfolio changed events of the asset profile ${getAssetProfileIdentifier({ dataSource, symbol })}`,
--
in method mergeAssetProfile L590-802
746-    } catch (error) {
747:      this.logger.error(
748-        `Could not merge the asset profile ${mergeDescription}`,
--
779-    } catch (error) {
780:      this.logger.error(
781-        `The asset profile ${mergeDescription} has been merged, but the market data could not be gathered`,
--
791-    if
[shortened]
```

## 06:58:11 Result (read_slice)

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

## 06:58:13 Thinking

I'm checking how the error argument is passed at line 290 in asset-profiles, and I'll match that pattern for the logger call. Then I'll apply the change and verify it.

## 06:58:14 Action (read_slice)

```
{
  "path": "apps/api/src/app/endpoints/asset-profiles/asset-profiles.service.ts",
  "start_line": 280,
  "end_line": 298
}
```

## 06:58:15 Action (grep)

```
{
  "pattern": "public (async )?addJobsToQueue|private (async )?addJobsToQueue",
  "path": "apps/api/src/services/queues/data-gathering/data-gathering.service.ts",
  "context": 30
}
```

## 06:58:15 Action (glob)

```
{
  "pattern": "apps/api/src/app/endpoints/activities/*"
}
```

## 06:58:15 Result (read_slice)

```
apps/api/src/app/endpoints/asset-profiles/asset-profiles.service.ts lines 277-301, bytes 8447-9051 of 34451; starts inside const jobs L276-280; ends inside method getAssetProfile L298-353
277	      dataSource,
	      force,
	      symbol
280	    });
	
	    void Promise.allSettled(
	      jobs.map((job) => {
	        return job.finished();
	      })
	    )
	      .then(() => {
	        return this.emitPortfolioChangedEvents(symbolProfileId);
	      })
290	      .catch((error) => {
	        this.logger.error(
	          `Could not emit the portfolio changed events of the asset profile ${getAssetProfileIdentifier({ dataSource, symbol })}`,
	          error.stack
	        );
	      });
	  }
	
	  public async getAssetProfile({
	    dataSource,
300	    symbol
	  }: AssetProfileIdentifier): Promise<AdminMarketDataDetails> {
```

## 06:58:15 Result (grep)

```
1 match in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 17963
scan_start_byte: 0

apps/api/src/services/queues/data-gathering/data-gathering.service.ts
in method addJobsToQueue L76-80
46-
47-@Injectable()
48-export class DataGatheringService {
49-  private readonly logger = new Logger(DataGatheringService.name);
50-
51-  public constructor(
52-    @Inject('DataEnhancers')
53-    private readonly dataEnhancers: DataEnhancerInterface[],
54-    @InjectQueue(DATA_GATHERING_QUEUE)
55-    private readonly dataGatheringQueue: Queue,
56-    private readonly dataProviderService: DataProviderService,
57-    private readonly exchangeRateDataService: ExchangeRateDataService,
58-    private readonly marketDataService: MarketDataService,
59-    private readonly prismaService: PrismaService,
60-    private readonly propertyService: PropertyService,
61-    private readonly symbolProfileService: SymbolProfileService
62-  ) {}
63-
64-  public async addJobToQueue({
65-    data,
66-    name,
67-    opts
68-  }: {
69-    data: any;
70-    name: string;
71-    opts?: JobOptions;
72-  }) {
73-    return this.dataGatheringQueue.add(name, data, opts);
74-  }
75-
76:  public async addJobsToQueue(
77-    jobs: { data: any; name: string; opts?: JobOptions }[]
78-  ) {
79-    return this.dataGatheringQueue.addBulk(jobs);
80-  }
81-
82-  public async gatherAssetProfiles(
83-    aAssetProfileIdentifiers?: AssetProfileIdentifier[]
84-  ) {
85-    let assetProfileIdentifiers = aAssetProfileIde
[shortened]
```

## 06:58:15 Result (glob)

```
glob: 4 paths

apps/api/src/app/endpoints/activities/activities-filter.dto.ts
apps/api/src/app/endpoints/activities/activities.controller.ts
apps/api/src/app/endpoints/activities/activities.module.ts
apps/api/src/app/endpoints/activities/get-activities.dto.ts
```

## 06:58:19 Thinking

I'm checking whether `error.stack` could throw inside the catch block if `error` is undefined, and settling on the usual convention, since `error` is typed `any` and that's fine. Then I'm noting that `gatherSymbols` is declared `public async`, so any synchronous throw from formatting becomes a rejection instead of escaping.

## 06:58:22 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/activities/activities.controller.ts",
      "search": "  HttpException,\n  Param,",
      "replace": "  HttpException,\n  Logger,\n  Param,"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/activities/activities.controller.ts",
      "search": "export class ActivitiesController {\n",
      "replace": "export class ActivitiesController {\n  private readonly logger = new Logger(ActivitiesController.name);\n\n"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/activities/activities.controller.ts",
      "search": "      this.dataGatheringService.gatherSymbols({\n        dataGatheringItems: [\n          {\n            dataSource: activity.SymbolProfile.dataSource,\n            date: activity.date,\n            symbol: activity.SymbolProfile.symbol\n          }\n        ],\n        priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH\n      });\n",
      "replace": "      this.dataGatheringService\n        .gatherSymbols({\n          dataGatheringItems: [\n            {\n              dataSource: activity.SymbolProfile.dataSource,\n              date: activity.date,\n              symbol: activity.SymbolProfile.symbol\n            }\n          ],\n          priority: DATA_GATHERING_QUEUE_PRIORITY_HIGH\n        })\n        .catch((error) => {\n          this.logger.error(\n            `Could not gather the symbol data of the asset profile ${getAssetProfileIdentifier({ dataSource: activity.SymbolProfile.dataSource, symbol: activity.SymbolProfile.symbol })}`,\n            error.stack\n          );\n        });\n"
    }
  ]
}
```

## 06:58:22 Result (apply_patch)

```
M activities.controller.ts +20 -10 (lines 39, 56-57, 291-307)
```
