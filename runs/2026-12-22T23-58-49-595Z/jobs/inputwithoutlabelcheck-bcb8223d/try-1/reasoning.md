# How Tirion worked on libs/ui/src/lib/tags-selector/tags-selector.component.html, InputWithoutLabelCheck, try 1

Times are in UTC.

## 01:01:59 Action (read_slice)

```
{
  "path": "libs/ui/src/lib/tags-selector/tags-selector.component.html"
}
```

## 01:01:59 Action (grep)

```
{
  "pattern": "i18n-aria-label|aria-label=|gf-tags-selector",
  "include": [
    "*.html"
  ]
}
```

## 01:02:00 Action (grep)

```
{
  "pattern": ".",
  "path": "libs/ui/src/lib/tags-selector/tags-selector.component.ts"
}
```

## 01:02:00 Result (read_slice)

```
libs/ui/src/lib/tags-selector/tags-selector.component.html lines 1-72, bytes 0-2366 of 2366
1	<div class="row">
	  <div class="col">
	    @if (readonly) {
	      <div class="h5 mb-0" i18n>Tags</div>
	      @if (
	        tagsSelected().length > 0 || (tagsReadOnly && tagsReadOnly.length > 0)
	      ) {
	        <mat-chip-set>
	          @if (tagsReadOnly) {
10	            @for (tag of tagsReadOnly; track tag.id) {
	              <mat-chip>{{ tag.name }}</mat-chip>
	            }
	          }
	          @for (tag of tagsSelected(); track tag.id) {
	            <mat-chip>{{ tag.name }}</mat-chip>
	          }
	        </mat-chip-set>
	      } @else {
	        <div>–</div>
20	      }
	    } @else {
	      <mat-form-field appearance="outline" class="w-100 without-hint">
	        <mat-label i18n>Tags</mat-label>
	        <mat-chip-grid #tagsChipList>
	          @if (tagsReadOnly) {
	            @for (tag of tagsReadOnly; track tag.id) {
	              <mat-chip-row disabled [removable]="false">
	                {{ tag.name }}
	              </mat-chip-row>
30	            }
	          }
	          @for (tag of tagsSelected(); track tag.id) {
	            <mat-chip-row [removable]="true" (removed)="onRemoveTag(tag)">
	              {{ tag.name }}
	              <button matChipRemove type="button">
	                <ion-icon name="close-outline" />
	              </button>
	            </mat-chip-row>
	          }
40	          <input
	            #tagInput
	            [formControl]="
[shortened]
```

## 01:02:00 Result (grep)

```
53 matches in 37 files (157 files searched)
symlink_dirs_not_expanded: {"count":3,"links":[".claude/skills/angular-developer",".claude/skills/karpathy-guidelines",".claude/skills/nestjs-best-practices"]}

apps/client/src/app/components/account-detail-dialog/account-detail-dialog.html
162:              <gf-tags-selector [readonly]="true" [tags]="tags" />

apps/client/src/app/components/holding-detail-dialog/holding-detail-dialog.html
349:                <gf-tags-selector

apps/client/src/app/components/rule/rule-settings-dialog/rule-settings-dialog.html
46:                aria-label="Threshold Min"
--
48:                i18n-aria-label
--
52:                aria-label="Threshold Max"
--
54:                i18n-aria-label
--
96:                aria-label="Threshold Min"
--
98:                i18n-aria-label
--
139:                aria-label="Threshold Max"
--
141:                i18n-aria-label

apps/client/src/app/components/user-account-scratchpad/user-account-scratchpad.html
12:      aria-label="Scratchpad"
--
15:      i18n-aria-label

apps/client/src/app/pages/accounts/create-or-update-account-dialog/create-or-update-account-dialog.html
100:      <gf-tags-selector

apps/client/src/app/pages/blog/2021/07/hallo-ghostfolio/hallo-ghostfolio-page.html
201:        <nav aria-label="breadcrumb">

apps/client/src/app/pages/blog/2021/07/hello-ghostfolio/hello-ghostfolio-page.html
181:        <nav aria-label="breadcrumb">

apps/client/src/app/pages/blog/2022/01/first-months-in-open-so
[shortened]
```

## 01:02:00 Result (grep)

```
180 matches in 1 file (1 file searched); truncated (output_byte_cap)
next_offset: 180
truncated_hint: the page stopped at output_byte_cap -- page forward with `offset`, or narrow the pattern so fewer lines match; more matches may exist
scan_complete: true
scan_end_byte: 5579
scan_start_byte: 0

libs/ui/src/lib/tags-selector/tags-selector.component.ts
1:import { COMMA, ENTER } from '@angular/cdk/keycodes';
2:import { CommonModule } from '@angular/common';
3:import {
4:  ChangeDetectionStrategy,
5:  Component,
6:  CUSTOM_ELEMENTS_SCHEMA,
7:  ElementRef,
8:  Input,
9:  OnChanges,
10:  OnInit,
11:  signal,
12:  SimpleChanges,
13:  viewChild
14:} from '@angular/core';
15:import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
16:import {
17:  ControlValueAccessor,
18:  FormControl,
19:  FormsModule,
20:  NG_VALUE_ACCESSOR,
21:  ReactiveFormsModule
22:} from '@angular/forms';
23:import {
24:  MatAutocompleteModule,
25:  MatAutocompleteSelectedEvent
26:} from '@angular/material/autocomplete';
27:import { MatChipsModule } from '@angular/material/chips';
28:import { MatFormFieldModule } from '@angular/material/form-field';
29:import { MatInputModule } from '@angular/material/input';
30:import { IonIcon } from '@ionic/angular/standalone';
31:import { addIcons } from 'ionicons';
32:import { addCircleOutline, closeOutline } from 'ionicons/icons';
33:import { BehaviorSubject, Subject } from 'rxjs';
--
35:import { SelectedTag } from './interfaces/interfaces';
--
37:@Component({
38
[shortened]
```

## 01:02:03 Thinking

I'm placing the aria-label and i18n-aria-label attributes together on the activities-filter, right after #tagInput, following the usual ordering. The translation can be shared since the message id for "Tags" matches in meaning, so that checks out. Making the edit now.

## 01:02:03 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "libs/ui/src/lib/tags-selector/tags-selector.component.html",
      "search": "            #tagInput\n",
      "replace": "            #tagInput\n            aria-label=\"Tags\"\n            i18n-aria-label\n"
    }
  ]
}
```

## 01:02:04 Result (apply_patch)

```
M tags-selector.component.html +2 -0 (lines 42-43)
```
