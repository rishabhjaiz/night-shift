# How Tirion worked on apps/api/src/app/app.controller.ts, S9383, try 1

Times are in UTC.

## 14:47:19 Action (read_slice)

```
{
  "path": "apps/api/src/app/app.controller.ts"
}
```

## 14:47:19 Result (read_slice)

```
apps/api/src/app/app.controller.ts lines 1-20, bytes 0-513 of 513
1	import { ExchangeRateDataService } from '@ghostfolio/api/services/exchange-rate-data/exchange-rate-data.service';
	
	import { Controller, OnModuleInit } from '@nestjs/common';
	
	@Controller()
	export class AppController implements OnModuleInit {
	  public constructor(
	    private readonly exchangeRateDataService: ExchangeRateDataService
	  ) {}
10	
	  public onModuleInit() {
	    this.initialize();
	  }
	
	  private async initialize() {
	    try {
	      await this.exchangeRateDataService.initialize();
	    } catch {}
	  }
20	}
```

## 14:47:22 Thinking

The whole body is covered now, and the empty catch block looks fine as it stands. I'll switch to void there. An empty catch swallows errors without any trace, so I should flag that in the answer.

## 14:47:22 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/app/app.controller.ts",
      "search": "    this.initialize();",
      "replace": "    void this.initialize();"
    }
  ]
}
```

## 14:47:22 Result (apply_patch)

```
M app.controller.ts +1 -1 (line 12)
```
