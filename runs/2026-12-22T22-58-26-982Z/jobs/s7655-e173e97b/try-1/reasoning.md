# How Tirion worked on apps/client/src/app/pages/faq/overview/faq-overview-page.component.ts and 4 more files, S7655, try 1

Times are in UTC.

## 23:06:03 Action (shell)

```
cd apps/client/src/app/pages && sed -n '1,45p' faq/overview/faq-overview-page.component.ts && echo ------- && sed -n '1,50p' faq/saas/saas-page.component.ts && echo ------- && sed -n '1,60p' features/features-page.component.ts && echo ------- && sed -n '1,135p' portfolio/activities/create-or-update-activity-dialog/create-or-update-activity-dialog.component.ts && echo ------- && sed -n '1,240p' portfolio/activities/import-activities-dialog/import-activities-dialog.component.ts
```

## 23:06:03 Result (shell)

```
Exit code: 0
Output:
import { UserService } from '@ghostfolio/client/services/user/user.service';
import { User } from '@ghostfolio/common/interfaces';
import { publicRoutes } from '@ghostfolio/common/routes/routes';
import { GfPremiumIndicatorComponent } from '@ghostfolio/ui/premium-indicator';

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { RouterModule } from '@angular/router';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page' },
  imports: [GfPremiumIndicatorComponent, MatCardModule, RouterModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  selector: 'gf-faq-overview-page',
  styleUrls: ['./faq-overview-page.scss'],
  templateUrl: './faq-overview-page.html'
})
export class GfFaqOverviewPageComponent {
  public pricingUrl = `https://ghostfol.io/${document.documentElement.lang}/${publicRoutes.pricing.path}`;
  public routerLinkFeatures = publicRoutes.features.routerLink;
  public user: User;

  public constructor(
    private changeDetectorRef: ChangeDetectorRef,
    private destroyRef: DestroyRef,
    private userService: UserService
  ) {}

  public ngOnInit() {
    this.userService.stateChanged
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        if (state?.user) {
          this.user = stat
[shortened]
```

## 23:06:08 Thinking

I'm checking the import ordering is case-insensitive and that the ordering holds. The path is relative to the workspace root, and the class declaration line comes in around 71 characters, which is fine.

## 23:06:14 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/faq/overview/faq-overview-page.component.ts",
      "search": "  DestroyRef\n} from '@angular/core';",
      "replace": "  DestroyRef,\n  OnInit\n} from '@angular/core';"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/faq/overview/faq-overview-page.component.ts",
      "search": "export class GfFaqOverviewPageComponent {",
      "replace": "export class GfFaqOverviewPageComponent implements OnInit {"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/faq/saas/saas-page.component.ts",
      "search": "  DestroyRef\n} from '@angular/core';",
      "replace": "  DestroyRef,\n  OnInit\n} from '@angular/core';"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/faq/saas/saas-page.component.ts",
      "search": "export class GfSaasPageComponent {",
      "replace": "export class GfSaasPageComponent implements OnInit {"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/features/features-page.component.ts",
      "search": "  DestroyRef\n} from '@angular/core';",
      "replace": "  DestroyRef,\n  OnInit\n} from '@angular/core';"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/features/features-page.component.ts",
      "search": "export class GfFeaturesPageComponent {",
      "replace": "export class GfFeaturesPageComponent implements OnInit {"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/activities/create-or-update-activity-dialog/create-or-update-activity-dialog.component.ts",
      "search": "  inject\n} from '@angular/core';",
      "replace": "  inject,\n  OnInit\n} from '@angular/core';"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/activities/create-or-update-activity-dialog/create-or-update-activity-dialog.component.ts",
      "search": "export class GfCreateOrUpdateActivityDialogComponent {",
      "replace": "export class GfCreateOrUpdateActivityDialogComponent implements OnInit {"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/activities/import-activities-dialog/import-activities-dialog.component.ts",
      "search": "  inject,\n  signal\n} from '@angular/core';",
      "replace": "  inject,\n  OnInit,\n  signal\n} from '@angular/core';"
    },
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/pages/portfolio/activities/import-activities-dialog/import-activities-dialog.component.ts",
      "search": "export class GfImportActivitiesDialogComponent {",
      "replace": "export class GfImportActivitiesDialogComponent implements OnInit {"
    }
  ]
}
```

## 23:06:14 Result (apply_patch)

```
M faq-overview-page.component.ts +3 -2 (lines 11-12, 27)
M saas-page.component.ts +3 -2 (lines 11-12, 27)
M features-page.component.ts +3 -2 (lines 12-13, 33)
M create-or-update-activity-dialog.component.ts +3 -2 (lines 30-31, 83)
M import-activities-dialog.component.ts +2 -1 (lines 44, 113)
```
