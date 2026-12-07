import { type RefObject, useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

// After a link to another page, focus goes to its h1 (or to main when it has none), so a
// keyboard or screen reader user starts at the new page instead of the link they used.
// Not on the first load and not on a redirect.
export function usePageFocus(mainRef: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const previousPathRef = useRef(pathname);

  useEffect(() => {
    if (previousPathRef.current === pathname) return;
    previousPathRef.current = pathname;
    if (navigationType === 'REPLACE') return;
    // Wait one frame: the new page renders its heading after the route changes
    const frame = requestAnimationFrame(() => focusPageStart(mainRef.current));
    return () => cancelAnimationFrame(frame);
  }, [pathname, navigationType, mainRef]);
}

function focusPageStart(main: HTMLElement | null) {
  if (!main) return;
  const heading = main.querySelector('h1');
  if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  (heading ?? main).focus();
}
