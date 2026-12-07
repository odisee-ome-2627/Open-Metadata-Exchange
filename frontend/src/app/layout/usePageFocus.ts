import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import { useNavigationType } from 'react-router';

// After a link to another page, focus goes to its h1 (or to main when it has none yet), so a
// keyboard or screen reader user starts at the new page instead of the link they used.
// Not on the first load, not on a redirect, and not within a page (the sections of My Library).
export function usePageFocus(mainRef: RefObject<HTMLElement | null>, pagePath: string) {
  const navigationType = useNavigationType();
  // An effect event, so a redirect within the page (My Library's index) cannot cancel the focus move
  const isRedirect = useEffectEvent(() => navigationType === 'REPLACE');
  const previousPageRef = useRef(pagePath);

  useEffect(() => {
    if (previousPageRef.current === pagePath) return;
    previousPageRef.current = pagePath;
    if (isRedirect()) return;
    // Wait one frame: the new page renders its heading after the route changes
    const frame = requestAnimationFrame(() => focusPageStart(mainRef.current));
    return () => cancelAnimationFrame(frame);
  }, [pagePath, mainRef]);
}

function focusPageStart(main: HTMLElement | null) {
  if (!main) return;
  const heading = main.querySelector('h1');
  if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  (heading ?? main).focus();
}
