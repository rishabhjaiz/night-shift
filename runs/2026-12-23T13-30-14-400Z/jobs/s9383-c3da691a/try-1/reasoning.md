# How Tirion worked on apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts, S9383, try 1

Times are in UTC.

## 15:27:42 Action (grep)

```
{
  "path": "apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts",
  "pattern": "SubmitAssetProfileForm|console\\.|\\.catch\\(|void "
}
```

## 15:27:43 Action (read_slice)

```
{
  "path": "apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts",
  "start_line": 560,
  "end_line": 925
}
```

## 15:27:45 Action (grep)

```
{
  "path": "libs/common/src/lib",
  "pattern": "function validateObjectForForm",
  "context": 50
}
```

## 15:27:45 Result (grep)

```
7 matches in 1 file (1 file searched)
scan_complete: true
scan_end_byte: 30648
scan_start_byte: 0

apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts
in method onSubmitAssetProfileForm L647-787
647:  protected async onSubmitAssetProfileForm() {
--
690:      console.error($localize`Could not parse scraper configuration`, error);
--
742:      console.error($localize`Could not validate form`, error);
--
in fn <anonymous@775:15> L775-785
776:          console.error($localize`Could not save asset profile`, error);
--
in method onSubmitAssetProfileIdentifierForm L789-826
809:      console.error(error);
--
in method onTriggerSubmitAssetProfileForm L906-910
906:  protected onTriggerSubmitAssetProfileForm() {
--
908:      this.onSubmitAssetProfileForm();
```

## 15:27:45 Result (read_slice)

```
apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts lines 560-925, bytes 16768-27520 of 30648; starts inside method onGatherProfileDataBySymbol L554-562; ends inside method isNewSymbolValid L912-926
560	      .pipe(takeUntilDestroyed(this.destroyRef))
	      .subscribe();
	  }
	
	  protected onGatherSymbol({
	    dataSource,
	    range,
	    symbol
	  }: {
	    range?: DateRange;
570	  } & AssetProfileIdentifier) {
	    this.adminService
	      .gatherSymbol({ dataSource, range, symbol })
	      .pipe(takeUntilDestroyed(this.destroyRef))
	      .subscribe();
	  }
	
	  protected onAddSplit() {
	    const { date, denominator, numerator } =
	      this.assetProfileSplitForm.getRawValue();
580	
	    if (!date || !denominator || !numerator) {
	      return;
	    }
	
	    this.adminService
	      .postAssetProfileSplit({
	        dataSource: this.data.dataSource,
	        split: {
	          denominator,
590	          numerator,
	          date: format(date, DATE_FORMAT)
	        },
	        symbol: this.data.symbol
	      })
	      .pipe(takeUntilDestroyed(this.destroyRef))
	      .subscribe(() => {
	        this.assetProfileSplitForm.reset();
	
	        this.initialize();
600	      });
	  }
	
	  protected onDeleteSplit(aId: string) {
	    this.notificationService.confirm({
	      confirmFn: () => {
	        this.adminService
	          .deleteAssetProfileSplit({
	            dataSource: this.data.dataSource,
	            id: aId
[shortened]
```

## 15:27:45 Result (grep)

```
1 match in 1 file (212 files searched)

libs/common/src/lib/utils/form.util.ts
in fn validateObjectForForm L16-57
1-import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
2-import { FormGroup } from '@angular/forms';
3-import { plainToInstance } from 'class-transformer';
4-import { isJSON, validate } from 'class-validator';
5-
6-export function jsonValidator(): ValidatorFn {
7-  return (control: AbstractControl): ValidationErrors | null => {
8-    if (!isJSON(control.value)) {
9-      return { invalidJson: true };
10-    }
11-
12-    return null;
13-  };
14-}
15-
16:export async function validateObjectForForm<T>({
17-  classDto,
18-  form,
19-  ignoreFields = [],
20-  object
21-}: {
22-  classDto: new () => T;
23-  form: FormGroup;
24-  ignoreFields?: string[];
25-  object: T;
26-}): Promise<void> {
27-  const objectInstance = plainToInstance(classDto, object);
28-  const errors = await validate(objectInstance as object);
29-
30-  const nonIgnoredErrors = errors.filter(({ property }) => {
31-    return !ignoreFields.includes(property);
32-  });
33-
34-  if (nonIgnoredErrors.length === 0) {
35-    return Promise.resolve();
36-  }
37-
38-  for (const { constraints, property } of nonIgnoredErrors) {
39-    const formControl = form.get(property);
40-
41-    if (formControl) {
42-      formControl.setErrors({
43-        validationError: Object.values(constraints ?? {})[0]
44-      });
45-    }
46-
47-    const formControlInCustomCurrency = form.get(`${pro
[shortened]
```

## 15:27:47 Thinking

I'm checking whether a rejection could escape unhandled. The `assetProfile` building calls `getStringOrNull(value)`, which might throw, and `patchAssetProfile` builds its result synchronously, so I'll look at both. I also need to see whether the `void` call catches its own failures.

## 15:27:47 Action (grep)

```
{
  "path": [
    "libs/common/src/lib",
    "apps/client/src/app",
    "libs/ui/src/lib"
  ],
  "pattern": "function getStringOr(Null|Undefined)|public patchAssetProfile\\(",
  "context": 45
}
```

## 15:27:48 Action (grep)

```
{
  "path": [
    "apps/client/src",
    "libs/ui/src"
  ],
  "pattern": "^\\s*void [\\w.]+\\(|\\.catch\\(",
  "include": [
    "*.ts"
  ]
}
```

## 15:27:48 Result (grep)

```
3 matches in 2 files, 2 listed (856 files searched)
1 more match not listed, past about 6000 bytes of listing: libs/ui/src/lib/services/admin.service.ts L193; offset=2 lists them, grep with path=<file> lists one file's

libs/common/src/lib/helper.ts
514-}
515-
516-export function getLowercase(object: object, path: string) {
517-  const value = get(object, path);
518-
519-  if (isNil(value)) {
520-    return '';
521-  }
522-
523-  return isString(value) ? value.toLocaleLowerCase() : value;
524-}
525-
526-export function getNumberFormatDecimal(aLocale?: string) {
527-  const formatObject = new Intl.NumberFormat(aLocale).formatToParts(9999.99);
528-
529-  return formatObject.find(({ type }) => {
530-    return type === 'decimal';
531-  })?.value;
532-}
533-
534-export function getNumberFormatGroup(aLocale = getLocale()) {
535-  const formatObject = new Intl.NumberFormat(aLocale, {
536-    useGrouping: true
537-  }).formatToParts(9999.99);
538-
539-  return formatObject.find(({ type }) => {
540-    return type === 'group';
541-  })?.value;
542-}
543-
544-export function getStartOfUtcDate(aDate: Date) {
545-  const date = new Date(aDate);
546-  date.setUTCHours(0, 0, 0, 0);
547-
548-  return date;
549-}
550-
551-export function getStartOfUtcDateOfTomorrow() {
552-  return addDays(getStartOfUtcDate(new Date()), 1, { in: utc });
553-}
554-
555-export function getStartOfUtcDateOfYesterday() {
556-  return subDays(getStartOfUtcDate(new Date()), 1, { in: utc });
557-}
558-
559:export f
[shortened]
```

## 15:27:48 Result (grep)

```
26 matches in 20 files (370 files searched)

apps/client/src/app/app.component.ts
in method onClickSystemMessage L259-273
267:      void this.router.navigate(systemMessage.routerLink);
--
in fn <anonymous@351:21> L351-365
356:            void this.router.navigate([], {

apps/client/src/app/components/admin-market-data/admin-market-data.component.ts
in method onOpenAssetProfileDialog L317-327
321:    void this.router.navigate(

apps/client/src/app/components/admin-market-data/asset-profile-dialog-host/asset-profile-dialog-host.component.ts
in method navigateBack L118-122
119:    void this.router.navigate(
--
in method navigateToAssetProfileDialog L124-134
128:    void this.router.navigate(

apps/client/src/app/components/benchmark-comparator/benchmark-comparator.component.ts
in method onManageBenchmarks L147-153
149:      void this.router.navigate(

apps/client/src/app/components/home-holdings/home-holdings.component.ts
in method onHoldingClicked L169-175
171:      void this.router.navigate([], {

apps/client/src/app/components/home-overview/home-overview.component.ts
in method onHoldingClicked L166-172
168:      void this.router.navigate([], {

apps/client/src/app/components/home-watchlist/watchlist-dialog-host/watchlist-dialog-host.component.ts
in method navigateBack L67-71
68:    void this.router.navigate(

apps/client/src/app/components/user-account-access/access-dialog-host/access-dialog-host.component.ts
in method navigateBack L146-150
147:    void this.router.navigate(

[shortened]
```

## 15:27:51 Thinking

I'm checking whether a rejection could escape the JSON.parse try block, and it looks like the realistic cases are all caught. I'm also looking quickly at patchAssetProfile, which I'll handle with an edit, since the HTTP building there is synchronous. I'll confirm the symbolMapping value case while I'm editing, and that seems fine to go ahead with.

## 15:27:51 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/client/src/app/components/admin-market-data/asset-profile-dialog/asset-profile-dialog.component.ts",
      "search": "      this.onSubmitAssetProfileForm();",
      "replace": "      void this.onSubmitAssetProfileForm();"
    }
  ]
}
```

## 15:27:51 Action (read_slice)

```
{
  "path": "libs/ui/src/lib/services/admin.service.ts",
  "start_line": 190,
  "end_line": 235
}
```

## 15:27:52 Result (apply_patch)

```
M asset-profile-dialog.component.ts +1 -1 (line 908)
```

## 15:27:52 Result (read_slice)

```
libs/ui/src/lib/services/admin.service.ts lines 190-235, bytes 5056-5985 of 6680; starts inside method mergeAssetProfile L183-191; ends inside method postAssetProfileSplit L233-242
190	    );
	  }
	
	  public patchAssetProfile(
	    { dataSource, symbol }: AssetProfileIdentifier,
	    {
	      assetClass,
	      assetSubClass,
	      comment,
	      countries,
200	      currency,
	      dataGatheringFrequency,
	      dataSource: newDataSource,
	      isActive,
	      name,
	      scraperConfiguration,
	      sectors,
	      symbol: newSymbol,
	      symbolMapping,
	      url
210	    }: UpdateAssetProfileDto
	  ) {
	    return this.http.patch<EnhancedAssetProfile>(
	      `/api/v1/asset-profiles/${dataSource}/${encodeURIComponent(symbol)}`,
	      {
	        assetClass,
	        assetSubClass,
	        comment,
	        countries,
	        currency,
220	        dataGatheringFrequency,
	        dataSource: newDataSource,
	        isActive,
	        name,
	        scraperConfiguration,
	        sectors,
	        symbol: newSymbol,
	        symbolMapping,
	        url
	      }
230	    );
	  }
	
	  public postAssetProfileSplit({
	    dataSource,
	    split,
```
