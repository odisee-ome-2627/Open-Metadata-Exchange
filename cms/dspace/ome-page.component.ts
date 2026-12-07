import { isPlatformBrowser } from '@angular/common';
import { Component, inject, PLATFORM_ID } from '@angular/core';
import { UrlSegment } from '@angular/router';

// Every path under /ome is this one page, so OME handles its own links and deep links
export function omePath(segments: UrlSegment[]) {
  return segments[0]?.path === 'ome' ? { consumed: segments } : null;
}

// Browser only: Angular replaces the server-rendered page, so OME would start twice
@Component({
  selector: 'ds-ome-page',
  template: '@if (inBrowser) {<div data-ome data-base-path="/ome">Loading OME. If this stays, the OME node could not be reached.</div>}',
})
export class OmePageComponent {
  protected readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
}
