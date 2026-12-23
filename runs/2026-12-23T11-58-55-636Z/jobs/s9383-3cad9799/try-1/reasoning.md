# How Tirion worked on apps/api/src/app/endpoints/admin/admin.controller.ts, S9383, try 1

Times are in UTC.

## 12:04:33 Action (read_slice)

```
{
  "path": "apps/api/src/app/endpoints/admin/admin.controller.ts",
  "start_line": 1,
  "end_line": 260
}
```

## 12:04:34 Action (grep)

```
{
  "pattern": "Logger\\.error\\(|async gather(Max|RecentMarketData|Symbol)\\(",
  "path": "apps/api/src",
  "context": 4,
  "max_matches": 40
}
```

## 12:04:34 Result (read_slice)

```
apps/api/src/app/endpoints/admin/admin.controller.ts lines 1-260, bytes 0-7962 of 8322; ends inside class AdminController L51-271
1	import { AllowDuringImpersonation } from '@ghostfolio/api/decorators/allow-during-impersonation.decorator';
	import { HasPermission } from '@ghostfolio/api/decorators/has-permission.decorator';
	import { HasPermissionGuard } from '@ghostfolio/api/guards/has-permission.guard';
	import { ManualService } from '@ghostfolio/api/services/data-provider/manual/manual.service';
	import { DemoService } from '@ghostfolio/api/services/demo/demo.service';
	import { DataGatheringService } from '@ghostfolio/api/services/queues/data-gathering/data-gathering.service';
	import { getIntervalFromDateRange } from '@ghostfolio/common/calculation-helper';
	import {
	  DATA_GATHERING_QUEUE_PRIORITY_HIGH,
10	  DATA_GATHERING_QUEUE_PRIORITY_MEDIUM,
	  GATHER_ASSET_PROFILE_PROCESS_JOB_NAME,
	  GATHER_ASSET_PROFILE_PROCESS_JOB_OPTIONS
	} from '@ghostfolio/common/config';
	import { TestMarketDataDto, UpdatePropertyDto } from '@ghostfolio/common/dtos';
	import { getAssetProfileIdentifier } from '@ghostfolio/common/helper';
	import {
	  AdminResponse,
	  GatherSymbolForDateResponse,
	  SyncDemoUserAccountResponse,
20	  TestMarketDataResponse,
	  UpdatePropertyResponse
	} from '@ghostfolio/common/interfaces';
	import { permissions } from '@ghostfolio/common/permissions';
	import type { DateRange, PropertyKey } from '@ghostfolio/common/types';
	
	import { utc } from '@date-fns/u
[shortened]
```

## 12:04:34 Result (grep)

```
6 matches in 2 files (513 files searched)

apps/api/src/app/endpoints/admin/admin.controller.ts
in class AdminController L51-271
76-
77-  @HasPermission(permissions.accessAdminControl)
78-  @Post('gather')
79-  @UseGuards(AuthGuard('jwt'), HasPermissionGuard)
80:  public async gatherRecentMarketData(): Promise<void> {
81-    this.dataGatheringService.gatherRecentMarketData();
82-  }
83-
84-  @HasPermission(permissions.accessAdminControl)
85-  @Post('gather/max')
86-  @UseGuards(AuthGuard('jwt'), HasPermissionGuard)
87:  public async gatherMax(): Promise<void> {
88-    const assetProfileIdentifiers =
89-      await this.dataGatheringService.getActiveAssetProfileIdentifiers();
90-
91-    await this.dataGatheringService.addJobsToQueue(
--
in method gatherSymbol L166-186
162-
163-  @Post('gather/:dataSource/:symbol')
164-  @UseGuards(AuthGuard('jwt'), HasPermissionGuard)
165-  @HasPermission(permissions.accessAdminControl)
166:  public async gatherSymbol(
167-    @Param('dataSource', new ParseEnumPipe(DataSource))
168-    dataSource: DataSource,
169-    @Param('symbol') symbol: string,
170-    @Query('range') dateRange: DateRange

apps/api/src/services/queues/data-gathering/data-gathering.service.ts
in class DataGatheringService L48-635
256-      this.logger.error('Could not gather hourly market data', error);
257-    }
258-  }
259-
260:  public async gatherMax() {
261-    const dataGatheringItems = await this.getSymbolsMax();
262-    await this.gatherSymbols({
263-      dataGath
[shortened]
```

## 12:04:40 Thinking

I'm checking the existing logger context, which is 'AdminController', and I'm working out how Nest's logger.error handles a second argument that is an Error object, including how the context gets appended to the argument list and whether the second argument is treated as a stack.

I'm checking how Nest's logger handles an Error passed as the second argument, and it looks like both the error and the context end up printed as messages. The Error's stack may not show up depending on the version, but this follows the convention the services already use. I'm also noting that TypeScript's implicit any on the catch parameter is fine here, and that the user-controlled symbol in the log is a log-injection concern, though it's admin-only and the brief requires it.

## 12:04:42 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/admin/admin.controller.ts",
      "search": "    this.dataGatheringService.gatherRecentMarketData();",
      "replace": "    this.dataGatheringService.gatherRecentMarketData().catch((error) => {\n      this.logger.error('Could not gather recent market data', error);\n    });"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/admin/admin.controller.ts",
      "search": "    this.dataGatheringService.gatherMax();",
      "replace": "    this.dataGatheringService.gatherMax().catch((error) => {\n      this.logger.error('Could not gather max market data', error);\n    });"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/endpoints/admin/admin.controller.ts",
      "search": "    this.dataGatheringService.gatherSymbol({\n      dataSource,\n      date,\n      symbol\n    });",
      "replace": "    this.dataGatheringService\n      .gatherSymbol({\n        dataSource,\n        date,\n        symbol\n      })\n      .catch((error) => {\n        this.logger.error(\n          `Could not gather market data for ${symbol} (${dataSource})`,\n          error\n        );\n      });"
    }
  ]
}
```

## 12:04:42 Result (apply_patch)

```
M admin.controller.ts +18 -7 (lines 81-83, 110-112, 183-194)
```
