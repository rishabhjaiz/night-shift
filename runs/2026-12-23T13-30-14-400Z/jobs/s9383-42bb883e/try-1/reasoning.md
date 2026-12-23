# How Tirion worked on apps/client/src/main.ts, S9383, try 1

Times are in UTC.

## 15:14:35 Action (read_slice)

```
{
  "path": "apps/client/src/main.ts"
}
```

## 15:14:35 Result (read_slice)

```
apps/client/src/main.ts lines 1-130, bytes 0-4170 of 4170
1	import { InfoResponse } from '@ghostfolio/common/interfaces';
	import { filterGlobalPermissions } from '@ghostfolio/common/permissions';
	import { registerChartConfiguration } from '@ghostfolio/ui/chart';
	import { GF_ENVIRONMENT } from '@ghostfolio/ui/environment';
	import { GfNotificationModule } from '@ghostfolio/ui/notifications';
	
	import {
	  provideHttpClient,
	  withInterceptorsFromDi
10	} from '@angular/common/http';
	import {
	  enableProdMode,
	  importProvidersFrom,
	  provideZoneChangeDetection
	} from '@angular/core';
	import {
	  DateAdapter,
	  MAT_DATE_FORMATS,
	  MatNativeDateModule
20	} from '@angular/material/core';
	import {
	  MAT_DIALOG_DEFAULT_OPTIONS,
	  MatDialogConfig
	} from '@angular/material/dialog';
	import { MatPaginatorIntl } from '@angular/material/paginator';
	import { MatSnackBarModule } from '@angular/material/snack-bar';
	import { MatTooltipModule } from '@angular/material/tooltip';
	import { bootstrapApplication } from '@angular/platform-browser';
	import { RouterModule, TitleStrategy } from '@angular/router';
30	import { ServiceWorkerModule } from '@angular/service-worker';
	import { provideIonicAngular } from '@ionic/angular/standalone';
	import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill';
	import { provideMarkdown } from 'ngx-markdown';
	import { provideNgxSkeletonLoader } from 'ngx-skeleton-loader';
	
	import { CustomDateAdapter } from './app/adapter/cu
[shortened]
```

## 15:14:38 Thinking

I'm checking whether Prettier would keep the `.catch` chain on one line, and it should, since it's short and fits. I'm also confirming that the `})();` pattern only appears at line 130.

## 15:14:38 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/client/src/main.ts",
      "search": "\n})();",
      "replace": "\n})().catch((error) => console.error(error));"
    }
  ]
}
```

## 15:14:38 Result (apply_patch)

```
M main.ts +1 -1 (line 130)
```
