# How Tirion worked on apps/api/src/app/portfolio/calculator/portfolio-calculator.ts, S9383, try 1

Times are in UTC.

## 11:45:21 Action (read_slice)

```
{
  "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts",
  "start_line": 2360,
  "end_line": 2500
}
```

## 11:45:22 Action (grep)

```
{
  "pattern": "Logger|addJobToQueue|userId",
  "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts"
}
```

## 11:45:23 Action (grep)

```
{
  "pattern": "addJobToQueue\\(|addJobToQueue:",
  "path": "apps/api/src",
  "context": 8,
  "include": [
    "**/portfolio-snapshot*",
    "**/portfolio-calculator*.ts"
  ]
}
```

## 11:45:23 Result (read_slice)

```
apps/api/src/app/portfolio/calculator/portfolio-calculator.ts lines 2360-2500, bytes 79940-84046 of 85541; starts inside method getChartDateMap L2287-2374; ends inside method sortActivitiesOfSameDay L2497-2552
2360	      const yearEnd = endOfYear(date);
	
	      if (isWithinInterval(yearStart, interval)) {
	        // Add start of year (YYYY-01-01)
	        chartDateMap[format(yearStart, DATE_FORMAT)] = true;
	      }
	
	      if (isWithinInterval(yearEnd, interval)) {
	        // Add end of year (YYYY-12-31)
	        chartDateMap[format(yearEnd, DATE_FORMAT)] = true;
2370	      }
	    }
	
	    return chartDateMap;
	  }
	
	  private getDividendYieldPercent({
	    daysInMarket,
	    dividendInBaseCurrency,
	    investedCapital
2380	  }: {
	    daysInMarket: number;
	    dividendInBaseCurrency: Big;
	    investedCapital: Big;
	  }) {
	    return getAnnualizedPerformancePercent({
	      daysInMarket,
	      netPerformancePercentage: investedCapital.eq(0)
	        ? new Big(0)
	        : dividendInBaseCurrency.div(investedCapital)
2390	    });
	  }
	
	  @LogPerformance
	  private async initialize(attempt = 1) {
	    const startTimeTotal = performance.now();
	
	    let cachedPortfolioSnapshot: PortfolioSnapshot | undefined;
	    let isCachedPortfolioSnapshotExpired = false;
	
2400	    const calculationType = this.getPerformanceCalculationType();
	
	    const portfolioSnapshotKey = this.redisCacheService.getPortfolioSnapshotKey(
	      {
	        calculationType,
	        filters: 
[shortened]
```

## 11:45:23 Result (grep)

```
13 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 85541
scan_start_byte: 0

apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
60:import { Logger } from '@nestjs/common';
--
in class PortfolioCalculator L85-2553
90:  protected readonly logger = new Logger(PortfolioCalculator.name);
--
114:  private userId: string;
--
in method constructor L116-232
128:    userId
--
141:    userId: string;
--
210:    this.userId = userId;
--
in method computeHoldingBalancesByDate L2141-2285
2168:      const skipErrors = !!assetProfile.userId; // Skip errors for custom asset profiles
--
in const portfolioSnapshotKey L2402-2408
2406:        userId: this.userId
--
in method initialize L2394-2489
2443:        this.portfolioSnapshotService.addJobToQueue({
--
2448:            userId: this.userId
--
2461:          `Portfolio snapshot of user '${this.userId}' could not be computed after ${PortfolioCalculator.MAX_INITIALIZATION_ATTEMPTS} attempts`
--
2466:      await this.portfolioSnapshotService.addJobToQueue({
--
2471:          userId: this.userId
```

## 11:45:23 Result (grep)

```
4 matches in 3 files (57 files searched)

apps/api/src/app/portfolio/calculator/portfolio-calculator.ts
in method initialize L2394-2489
2435-        `Fetched portfolio snapshot from cache in ${(
2436-          (performance.now() - startTimeTotal) /
2437-          1000
2438-        ).toFixed(3)} seconds`
2439-      );
2440-
2441-      if (isCachedPortfolioSnapshotExpired) {
2442-        // Compute in the background
2443:        this.portfolioSnapshotService.addJobToQueue({
2444-          data: {
2445-            calculationType,
2446-            filters: this.filters,
2447-            userCurrency: this.currency,
2448-            userId: this.userId
2449-          },
2450-          name: PORTFOLIO_SNAPSHOT_PROCESS_JOB_NAME,
2451-          opts: {
--
2458-    } else {
2459-      if (attempt > PortfolioCalculator.MAX_INITIALIZATION_ATTEMPTS) {
2460-        throw new PortfolioSnapshotComputationError(
2461-          `Portfolio snapshot of user '${this.userId}' could not be computed after ${PortfolioCalculator.MAX_INITIALIZATION_ATTEMPTS} attempts`
2462-        );
2463-      }
2464-
2465-      // Wait for computation
2466:      await this.portfolioSnapshotService.addJobToQueue({
2467-        data: {
2468-          calculationType,
2469-          filters: this.filters,
2470-          userCurrency: this.currency,
2471-          userId: this.userId
2472-        },
2473-        name: PORTFOLIO_SNAPSHOT_PROCESS_JOB_NAME,
2474-        opts: {

apps/api/src/services/queues/portfolio-snap
[shortened]
```

## 11:45:36 Thinking

I'm confirming the async wrapper means sync throws become rejections, which is what I want. Next I'm settling on the logging call: I'll pass a message along with the error's stack, since the stack already includes the message. I'm also checking how the chained `.addJobToQueue(...).catch(...)` call should be laid out so it matches Prettier's formatting.

I'm working through how Prettier decides whether to break the `this.portfolioSnapshotService.addJobToQueue(...).catch(...)` chain across lines. With only two call groups after `this`, it looks like the chain stays on one line unless something forces a break.

I'm checking how Prettier lays out the `.addJobToQueue(...).catch(...)` chain, since it only has two call groups after `this` and may keep it on one line.

I'm checking how Prettier decides whether the chain stays on one line, and whether two call groups after `this` fall under its cutoff for breaking.

Prettier keeps the chain broken here because the object argument has a newline after its opening brace, which forces the break even with only two call groups.

## 11:45:39 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/portfolio/calculator/portfolio-calculator.ts",
      "search": "        this.portfolioSnapshotService.addJobToQueue({\n          data: {\n            calculationType,\n            filters: this.filters,\n            userCurrency: this.currency,\n            userId: this.userId\n          },\n          name: PORTFOLIO_SNAPSHOT_PROCESS_JOB_NAME,\n          opts: {\n            ...PORTFOLIO_SNAPSHOT_PROCESS_JOB_OPTIONS,\n            jobId,\n            priority: PORTFOLIO_SNAPSHOT_COMPUTATION_QUEUE_PRIORITY_LOW\n          }\n        });\n",
      "replace": "        this.portfolioSnapshotService\n          .addJobToQueue({\n            data: {\n              calculationType,\n              filters: this.filters,\n              userCurrency: this.currency,\n              userId: this.userId\n            },\n            name: PORTFOLIO_SNAPSHOT_PROCESS_JOB_NAME,\n            opts: {\n              ...PORTFOLIO_SNAPSHOT_PROCESS_JOB_OPTIONS,\n              jobId,\n              priority: PORTFOLIO_SNAPSHOT_COMPUTATION_QUEUE_PRIORITY_LOW\n            }\n          })\n          .catch((error) => {\n            this.logger.error(\n              `Queueing the background portfolio snapshot calculation of user '${this.userId}' failed`,\n              error instanceof Error ? error.stack : error\n            );\n          });\n"
    }
  ]
}
```

## 11:45:39 Result (apply_patch)

```
M portfolio-calculator.ts +21 -14 (lines 2443-2463)
```
