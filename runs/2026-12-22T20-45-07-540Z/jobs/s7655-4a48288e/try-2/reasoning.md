# How Tirion worked on apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts, S7655, try 2

Times are in UTC.

## 20:50:21 Action (read_slice)

```
{
  "path": "apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts"
}
```

## 20:50:22 Action (shell)

```
git status --short && git diff HEAD
```

## 20:50:22 Result (read_slice)

```
apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts lines 1-279, bytes 0-8853 of 8853
1	import { ImpersonationStorageService } from '@ghostfolio/client/services/impersonation-storage.service';
	import { UserService } from '@ghostfolio/client/services/user/user.service';
	import {
	  COMMENT_MAXIMUM_LENGTH,
	  TAG_ID_DRAFT
	} from '@ghostfolio/common/config';
	import { CreateAccountDto, UpdateAccountDto } from '@ghostfolio/common/dtos';
	import { getStringOrNull } from '@ghostfolio/common/helper';
	import { hasPermission, permissions } from '@ghostfolio/common/permissions';
10	import { validateObjectForForm } from '@ghostfolio/common/utils';
	import type { Platform, Tag } from '@ghostfolio/prisma/browser';
	import { GfCurrencySelectorComponent } from '@ghostfolio/ui/currency-selector';
	import { GfEntityLogoComponent } from '@ghostfolio/ui/entity-logo';
	import { translate } from '@ghostfolio/ui/i18n';
	import { DataService } from '@ghostfolio/ui/services';
	import { GfTagsSelectorComponent } from '@ghostfolio/ui/tags-selector';
	
	import { CommonModule } from '@angular/common';
	import {
20	  ChangeDetectionStrategy,
	  Component,
	  DestroyRef,
	  inject,
	  OnInit
	} from '@angular/core';
	import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
	import {
	  AbstractControl,
	  FormBuilder,
30	  FormGroup,
	  ReactiveFormsModule,
	  ValidatorFn,
	  Validators
	} from '@angular/forms';
	import { MatAutocompl
[shortened]
```

## 20:50:22 Result (shell)

```
Exit code: 0
Output:
 M apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts
diff --git a/apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts b/apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts
index 12f9075..2ecdf9d 100644
--- a/apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts
+++ b/apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.component.ts
@@ -20,7 +20,8 @@ import {
   ChangeDetectionStrategy,
   Component,
   DestroyRef,
-  inject
+  inject,
+  OnInit
 } from '@angular/core';
 import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
 import {
@@ -64,7 +65,7 @@ import { CreateOrUpdateAccountDialogParams } from './interfaces/interfaces';
   styleUrls: ['./create-or-update-account-dialog.scss'],
   templateUrl: 'create-or-update-account-dialog.html'
 })
-export class GfCreateOrUpdateAccountDialogComponent {
+export class GfCreateOrUpdateAccountDialogComponent implements OnInit {
   protected readonly COMMENT_MAXIMUM_LENGTH = COMMENT_MAXIMUM_LENGTH;
 
   protected accountForm: FormGroup;
```
