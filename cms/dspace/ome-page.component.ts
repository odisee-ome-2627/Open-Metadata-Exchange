import { Component } from '@angular/core';
import { UrlSegment } from '@angular/router';

// Every path under /ome is this one page, so OME handles its own links and deep links
export function omePath(segments: UrlSegment[]) {
  return segments[0]?.path === 'ome' ? { consumed: segments } : null;
}

// ome.js, loaded from the node by the headTags in config.prod.yml, starts OME in this element
@Component({
  selector: 'ds-ome-page',
  template: '<div data-ome data-base-path="/ome"></div>',
})
export class OmePageComponent {}
