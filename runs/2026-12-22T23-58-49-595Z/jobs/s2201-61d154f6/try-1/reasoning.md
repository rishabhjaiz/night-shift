# How Tirion worked on libs/ui/src/lib/world-map-chart/world-map-chart.component.ts, S2201, try 1

Times are in UTC.

## 01:53:53 Action (read_slice)

```
{
  "path": "libs/ui/src/lib/world-map-chart/world-map-chart.component.ts"
}
```

## 01:53:56 Result (read_slice)

```
libs/ui/src/lib/world-map-chart/world-map-chart.component.ts lines 1-160, bytes 0-4003 of 4003
1	import { getCountryName, getLocale } from '@ghostfolio/common/helper';
	
	import {
	  ChangeDetectionStrategy,
	  ChangeDetectorRef,
	  Component,
	  Input,
	  OnChanges,
	  OnDestroy
10	} from '@angular/core';
	import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';
	import svgMap from 'svgmap';
	
	@Component({
	  changeDetection: ChangeDetectionStrategy.OnPush,
	  imports: [NgxSkeletonLoaderModule],
	  selector: 'gf-world-map-chart',
	  styleUrls: ['./world-map-chart.component.scss'],
	  templateUrl: './world-map-chart.component.html'
20	})
	export class GfWorldMapChartComponent implements OnChanges, OnDestroy {
	  @Input() public countries: {
	    [code: string]: { name?: string; value: number };
	  };
	  @Input() public format: string;
	  @Input() public isInPercentage?: boolean = false;
	  @Input() public locale?: string = getLocale();
	
	  public isLoading = true;
30	  public svgMapElement: any;
	
	  public constructor(private changeDetectorRef: ChangeDetectorRef) {}
	
	  public ngOnChanges() {
	    // Create a copy before manipulating countries object
	    this.countries = structuredClone(this.countries);
	
	    if (this.countries) {
	      this.isLoading = true;
40	
	      this.destroySvgMap();
	
	      this.initialize();
	    }
	  }
	
	  public ngOnDestroy() {
	    this.destroySvgMap();
	  }
50	
	  private initialize() {
	    if (this.isInPercentage) {
	      // Co
[shortened]
```

## 01:53:58 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "libs/ui/src/lib/world-map-chart/world-map-chart.component.ts",
      "search": "Object.keys(this.countries).map((country) => {",
      "replace": "Object.keys(this.countries).forEach((country) => {",
      "allow_multiple": true
    }
  ]
}
```

## 01:53:58 Result (apply_patch)

```
M world-map-chart.component.ts +3 -3 (lines 55, 59, 66)
```
