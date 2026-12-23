# How Tirion worked on apps/api/src/services/cron/cron.service.ts, S9383, try 1

Times are in UTC.

## 14:07:40 Action (read_slice)

```
{
  "path": "apps/api/src/services/cron/cron.service.ts"
}
```

## 14:07:41 Action (grep)

```
{
  "pattern": "(async|await|return) .*(tweetFearAndGreedIndex|resetAnalytics)\\(",
  "path": "apps/api/src",
  "context": 30
}
```

## 14:07:41 Result (read_slice)

```
apps/api/src/services/cron/cron.service.ts lines 1-95, bytes 0-3516 of 3516
1	import { ConfigurationService } from '@ghostfolio/api/services/configuration/configuration.service';
	import { PropertyService } from '@ghostfolio/api/services/property/property.service';
	import { DataGatheringService } from '@ghostfolio/api/services/queues/data-gathering/data-gathering.service';
	import { StatisticsGatheringService } from '@ghostfolio/api/services/queues/statistics-gathering/statistics-gathering.service';
	import { TwitterBotService } from '@ghostfolio/api/services/twitter-bot/twitter-bot.service';
	import { UserService } from '@ghostfolio/api/services/user/user.service';
	import {
	  DATA_GATHERING_QUEUE_PRIORITY_LOW,
	  GATHER_ASSET_PROFILE_PROCESS_JOB_NAME,
10	  GATHER_ASSET_PROFILE_PROCESS_JOB_OPTIONS,
	  PROPERTY_IS_DATA_GATHERING_ENABLED
	} from '@ghostfolio/common/config';
	import { getAssetProfileIdentifier } from '@ghostfolio/common/helper';
	
	import { Injectable } from '@nestjs/common';
	import { Cron, CronExpression } from '@nestjs/schedule';
	
	@Injectable()
	export class CronService {
20	  private static readonly EVERY_HOUR_AT_RANDOM_MINUTE = `${new Date().getMinutes()} * * * *`;
	  private static readonly EVERY_SUNDAY_AT_LUNCH_TIME = '0 12 * * 0';
	
	  public constructor(
	    private readonly configurationService: ConfigurationService,
	    private readonly dataGatheringService: DataGatheringService,
	    private readonly propertyService: PropertyService,
	    priv
[shortened]
```

## 14:07:41 Result (grep)

```
2 matches in 2 files (514 files searched)

apps/api/src/services/twitter-bot/twitter-bot.service.ts
in method tweetFearAndGreedIndex L61-106
31-      'TWITTER_ACCESS_TOKEN_SECRET'
32-    );
33-    const accessToken = this.configurationService.get('TWITTER_ACCESS_TOKEN');
34-    const appKey = this.configurationService.get('TWITTER_API_KEY');
35-    const appSecret = this.configurationService.get('TWITTER_API_SECRET');
36-
37-    const areCredentialsSet = !!(
38-      accessSecret &&
39-      accessToken &&
40-      appKey &&
41-      appSecret
42-    );
43-
44-    if (areCredentialsSet) {
45-      this.twitterClient = new TwitterApi({
46-        accessSecret,
47-        accessToken,
48-        appKey,
49-        appSecret
50-      }).readWrite;
51-    } else if (
52-      this.configurationService.get('ENABLE_FEATURE_FEAR_AND_GREED_INDEX') &&
53-      this.configurationService.get('ENABLE_FEATURE_SUBSCRIPTION')
54-    ) {
55-      this.logger.warn(
56-        'ENABLE_FEATURE_FEAR_AND_GREED_INDEX and ENABLE_FEATURE_SUBSCRIPTION are enabled, but not all TWITTER_* credentials are set. The twitter bot service does not post the Fear & Greed Index.'
57-      );
58-    }
59-  }
60-
61:  public async tweetFearAndGreedIndex() {
62-    if (
63-      !this.twitterClient ||
64-      !this.configurationService.get('ENABLE_FEATURE_FEAR_AND_GREED_INDEX') ||
65-      isWeekend(new Date())
66-    ) {
67-      return;
68-    }
69-
70-    try {
71-      const symbolItem = await this.symbolServi
[shortened]
```

## 14:07:44 Thinking

I'm checking whether @nestjs/schedule catches rejected promises, and the wrapper in schedule.explorer does wrap handlers in an async try/catch that logs errors. I also want to confirm the installed version in package.json, and I'm reasoning that Prisma's lazy promises still run when returned from an async function, since the thenable gets resolved.

## 14:07:45 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/cron/cron.service.ts",
      "search": "      this.twitterBotService.tweetFearAndGreedIndex();",
      "replace": "      await this.twitterBotService.tweetFearAndGreedIndex();"
    },
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/cron/cron.service.ts",
      "search": "      this.userService.resetAnalytics();",
      "replace": "      await this.userService.resetAnalytics();"
    }
  ]
}
```

## 14:07:45 Action (grep)

```
{
  "pattern": "\"@nestjs/schedule\"",
  "path": "package.json"
}
```

## 14:07:46 Action (grep)

```
{
  "pattern": "runEveryDayAt(FivePm|Midnight)|unhandledRejection",
  "path": "apps/api"
}
```

## 14:07:46 Result (apply_patch)

```
M cron.service.ts +2 -2 (lines 50, 57)
```

## 14:07:46 Result (grep)

```
1 match in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 8428
scan_start_byte: 0

package.json
91:    "@nestjs/schedule": "6.1.3",
```

## 14:07:46 Result (grep)

```
2 matches in 1 file (522 files searched)

apps/api/src/services/cron/cron.service.ts
48:  public async runEveryDayAtFivePm() {
--
55:  public async runEveryDayAtMidnight() {
```
