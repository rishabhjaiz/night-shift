# How Tirion worked on apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts, S7655, try 1

Times are in UTC.

## 23:21:48 Action (read_slice)

```
{
  "path": "apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts"
}
```

## 23:21:48 Result (read_slice)

```
apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts lines 1-153, bytes 0-4571 of 4571
1	import { GfRulesComponent } from '@ghostfolio/client/components/rules/rules.component';
	import { ImpersonationStorageService } from '@ghostfolio/client/services/impersonation-storage.service';
	import { UserService } from '@ghostfolio/client/services/user/user.service';
	import { UpdateUserSettingDto } from '@ghostfolio/common/dtos';
	import { SubscriptionType } from '@ghostfolio/common/enums';
	import {
	  PortfolioReportResponse,
	  PortfolioReportRule
	} from '@ghostfolio/common/interfaces';
10	import { User } from '@ghostfolio/common/interfaces/user.interface';
	import { hasPermission, permissions } from '@ghostfolio/common/permissions';
	import { GfPremiumIndicatorComponent } from '@ghostfolio/ui/premium-indicator';
	import { DataService } from '@ghostfolio/ui/services';
	
	import {
	  ChangeDetectionStrategy,
	  ChangeDetectorRef,
	  Component,
	  DestroyRef
20	} from '@angular/core';
	import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
	import { IonIcon } from '@ionic/angular/standalone';
	import { addIcons } from 'ionicons';
	import {
	  checkmarkCircleOutline,
	  removeCircleOutline,
	  warningOutline
	} from 'ionicons/icons';
	import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';
30	
	@Component({
	  changeDetection: ChangeDetectionStrategy.OnPush,
	  imports: [
	    GfPremiumIndicatorComponent,
	    GfRulesComponent,
	    IonIcon,
	    NgxSke
[shortened]
```

## 23:21:51 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts",
      "search": "  DestroyRef\n} from",
      "replace": "  DestroyRef,\n  OnInit\n} from"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/x-ray/x-ray-page.component.ts",
      "search": "export class GfXRayPageComponent {",
      "replace": "export class GfXRayPageComponent implements OnInit {"
    }
  ]
}
```

## 23:21:51 Result (apply_patch)

```
M x-ray-page.component.ts +3 -2 (lines 19-20, 44)
```
