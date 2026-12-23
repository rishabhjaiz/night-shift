# How Tirion worked on apps/api/src/services/user/user.service.ts and 3 more files, S7737, try 2

Times are in UTC.

## 03:55:56 Action (diff_context)

```
{
  "include_patch": true
}
```

## 03:55:57 Action (grep)

```
{
  "pattern": "withRefresh|afterClosed|MatDialogRef<|dialog\\.open",
  "path": [
    "apps/client/src/app/pages/portfolio/activities/activities-page.component.ts",
    "libs/ui/src/lib/historical-market-data-editor"
  ],
  "context": 4
}
```

## 03:55:58 Action (grep)

```
{
  "pattern": "createUser\\(|loadData\\(",
  "path": [
    "apps/api/src",
    "apps/client/src/app/components/admin-market-data"
  ],
  "context": 8
}
```

## 03:55:58 Action (read_slice)

```
{
  "path": "apps/api/src/services/user/user.service.ts",
  "start_line": 605,
  "end_line": 700
}
```

## 03:55:58 Result (diff_context)

```
diff_context worktree: 4 files changed, +19 -23
git branch main at 15087cee9233, default branch main

diff --git a/apps/api/src/services/user/user.service.ts b/apps/api/src/services/user/user.service.ts
index a86c785..ea79e82 100644
--- a/apps/api/src/services/user/user.service.ts
+++ b/apps/api/src/services/user/user.service.ts
@@ -605,15 +605,13 @@ export class UserService {
     });
   }
 
-  public async createUser(
-    {
-      data,
-      languageCode
-    }: {
-      data: Prisma.UserCreateInput;
-      languageCode?: string;
-    } = { data: {} }
-  ): Promise<User> {
+  public async createUser({
+    data = {},
+    languageCode
+  }: {
+    data?: Prisma.UserCreateInput;
+    languageCode?: string;
+  } = {}): Promise<User> {
     data.provider ??= 'ANONYMOUS';
 
     if (!data.role) {
diff --git a/apps/client/src/app/components/admin-market-data/admin-market-data.component.ts b/apps/client/src/app/components/admin-market-data/admin-market-data.component.ts
index e1a17fd..c8f6e12 100644
--- a/apps/client/src/app/components/admin-market-data/admin-market-data.component.ts
+++ b/apps/client/src/app/components/admin-market-data/admin-market-data.component.ts
@@ -326,17 +326,15 @@ export class GfAdminMarketDataComponent implements AfterViewInit, OnInit {
     );
   }
 
-  private loadData(
-    {
-      pageIndex,
-      sortColumn,
-      sortDirection
-    }: {
-      pageIndex: number;
-      sortColumn?: string;
-      sortDirection?: SortDirection;
-    } = { pag
[shortened]
```

## 03:55:58 Result (grep)

```
16 matches in 3 files (10 files searched)

apps/client/src/app/pages/portfolio/activities/activities-page.component.ts
in const dialogRef L221-233
217-      });
218-  }
219-
220-  protected onImport() {
221:    const dialogRef = this.dialog.open<
222-      GfImportActivitiesDialogComponent,
223-      ImportActivitiesDialogParams,
224-      ImportActivitiesDialogResult
225-    >(GfImportActivitiesDialogComponent, {
--
in method onImport L220-250
232-      width: this.deviceType === 'mobile' ? '100vw' : '50rem'
233-    });
234-
235-    dialogRef
236:      .afterClosed()
237-      .pipe(takeUntilDestroyed(this.destroyRef))
238:      .subscribe(({ withRefresh = false }: { withRefresh?: boolean } = {}) => {
239:        if (withRefresh) {
240-          this.userService
241-            .get(true)
242-            .pipe(takeUntilDestroyed(this.destroyRef))
243-            .subscribe();
--
in const dialogRef L253-266
249-      });
250-  }
251-
252-  protected onImportDividends() {
253:    const dialogRef = this.dialog.open<
254-      GfImportActivitiesDialogComponent,
255-      ImportActivitiesDialogParams,
256-      ImportActivitiesDialogResult
257-    >(GfImportActivitiesDialogComponent, {
--
in method onImportDividends L252-283
265-      width: this.deviceType === 'mobile' ? '100vw' : '50rem'
266-    });
267-
268-    dialogRef
269:      .afterClosed()
270-      .pipe(takeUntilDestroyed(this.destroyRef))
271:      .subscribe(({ withRefresh = false }: { withRefresh?: boolean } = {}) =
[shortened]
```

## 03:55:58 Result (grep)

```
12 matches in 4 files (527 files searched)

apps/api/src/app/endpoints/auth/auth.service.ts
in method validateOAuthLogin L72-105
82-        const isUserSignupEnabled =
83-          await this.propertyService.isUserSignupEnabled();
84-
85-        if (!isUserSignupEnabled) {
86-          throw new Error('Sign up forbidden');
87-        }
88-
89-        // Create new user if not found
90:        user = await this.userService.createUser({
91-          data: {
92-            provider,
93-            thirdPartyId
94-          }
95-        });
96-      }
97-
98-      return user.id;

apps/api/src/app/endpoints/users/user.controller.ts
in method signupUser L129-152
132-
133-    if (!isUserSignupEnabled) {
134-      throw new HttpException(
135-        getReasonPhrase(StatusCodes.FORBIDDEN),
136-        StatusCodes.FORBIDDEN
137-      );
138-    }
139-
140:    const { accessToken, id, role } = await this.userService.createUser({
141-      data: {},
142-      languageCode: data.languageCode
143-    });
144-
145-    return {
146-      role,
147-      accessToken: accessToken ?? undefined,
148-      authToken: this.jwtService.sign({

apps/api/src/services/user/user.service.ts
in method createUser L608-667
600-      skip,
601-      take,
602-      cursor,
603-      where,
604-      orderBy
605-    });
606-  }
607-
608:  public async createUser({
609-    data = {},
610-    languageCode
611-  }: {
612-    data?: Prisma.UserCreateInput;
613-    languageCode?: string;
614-  } = {}): Promise<U
[shortened]
```

## 03:55:58 Result (read_slice)

```
apps/api/src/services/user/user.service.ts lines 605-700, bytes 18330-20496 of 23596; starts inside method users L591-606; ends inside method deleteUser L669-705
605	    });
	  }
	
	  public async createUser({
	    data = {},
610	    languageCode
	  }: {
	    data?: Prisma.UserCreateInput;
	    languageCode?: string;
	  } = {}): Promise<User> {
	    data.provider ??= 'ANONYMOUS';
	
	    if (!data.role) {
	      const hasAdmin = await this.hasAdmin();
	
620	      data.role = hasAdmin ? 'USER' : 'ADMIN';
	    }
	
	    const user = await this.prismaService.user.create({
	      data: {
	        ...data,
	        accounts: {
	          create: {
	            currency: DEFAULT_CURRENCY,
	            name: this.i18nService.getTranslation({
630	              id: 'myAccount',
	              languageCode: getSupportedLanguageCode(languageCode)
	            })
	          }
	        },
	        settings: {
	          create: {
	            settings: {
	              currency: DEFAULT_CURRENCY
	            }
640	          }
	        }
	      }
	    });
	
	    if (this.configurationService.get('ENABLE_FEATURE_SUBSCRIPTION')) {
	      await this.prismaService.analytics.create({
	        data: {
	          user: { connect: { id: user.id } }
	        }
650	      });
	    }
	
	    if (data.provider === 'ANONYMOUS') {
	      const { accessToken, hashedAccessToken } = this.generateAccessToken({
	        userId: user.id
	      });
	
	      await this.prismaService.user.update({
	        data: { a
[shortened]
```

## 03:56:04 Thinking

I'm checking the ImportActivitiesDialogResult type and confirming that the subscribe line stays within the 80-column limit. Counting it out, the line comes to 79 characters, so it fits.

I'm working out whether the callback's destructured parameter needs an explicit type annotation. The dialog's afterClosed result can be undefined, so with a default of `= {}` the parameter would have to accept an empty object, and if withRefresh is required, that wouldn't type-check. Checking whether the type makes it required.

## 03:56:04 Action (grep)

```
{
  "pattern": "ImportActivitiesDialogResult|withRefresh|dialogRef\\.close\\(",
  "path": "apps/client/src/app/pages/portfolio/activities",
  "context": 3
}
```

## 03:56:04 Action (grep)

```
{
  "pattern": "\"(strict\\w*|noImplicit\\w*|exactOptionalPropertyTypes)\"",
  "path": [
    "tsconfig.base.json",
    "apps/client",
    "apps/api",
    "libs/ui"
  ],
  "include": [
    "**/tsconfig*.json"
  ]
}
```

## 03:56:05 Result (grep)

```
18 matches in 4 files (16 files searched)

apps/client/src/app/pages/portfolio/activities/activities-page.component.ts
36-import { GfImportActivitiesDialogComponent } from './import-activities-dialog/import-activities-dialog.component';
37-import {
38-  ImportActivitiesDialogParams,
39:  ImportActivitiesDialogResult
40-} from './import-activities-dialog/interfaces/interfaces';
41-
42-@Component({
--
in const dialogRef L221-233
221-    const dialogRef = this.dialog.open<
222-      GfImportActivitiesDialogComponent,
223-      ImportActivitiesDialogParams,
224:      ImportActivitiesDialogResult
225-    >(GfImportActivitiesDialogComponent, {
226-      data: {
227-        deviceType: this.deviceType,
--
in fn <anonymous@238:17> L238-249
235-    dialogRef
236-      .afterClosed()
237-      .pipe(takeUntilDestroyed(this.destroyRef))
238:      .subscribe(({ withRefresh = false }: { withRefresh?: boolean } = {}) => {
239:        if (withRefresh) {
240-          this.userService
241-            .get(true)
242-            .pipe(takeUntilDestroyed(this.destroyRef))
--
in const dialogRef L253-266
253-    const dialogRef = this.dialog.open<
254-      GfImportActivitiesDialogComponent,
255-      ImportActivitiesDialogParams,
256:      ImportActivitiesDialogResult
257-    >(GfImportActivitiesDialogComponent, {
258-      data: {
259-        activityTypes: ['DIVIDEND'],
--
in fn <anonymous@271:17> L271-282
268-    dialogRef
269-      .afterClosed()
270-      .pipe(takeUntilDestroyed(this.destr
[shortened]
```

## 03:56:05 Result (grep)

```
15 matches in 3 files (12 files searched)

tsconfig.base.json
28:    "strict": false,
29:    "strictNullChecks": true,
30:    "strictPropertyInitialization": false,
31:    "noImplicitReturns": false,
32:    "noImplicitAny": false,
33:    "noImplicitThis": true,
34:    "noImplicitOverride": true,

apps/client/tsconfig.json
24:    "strictInjectionParameters": true,
25:    "strictInputAccessModifiers": true,
26:    "strictTemplates": true

libs/ui/tsconfig.json
19:    "strict": false,
--
21:    "noImplicitReturns": true,
--
25:    "strictInjectionParameters": true,
26:    "strictInputAccessModifiers": true,
27:    "strictTemplates": true
```

## 03:56:12 Thinking

The data line should still be fine, since all the fields in Prisma.UserCreateInput are optional, so passing `{}` works just as it did before. The types check out too, so I don't need to change anything.
