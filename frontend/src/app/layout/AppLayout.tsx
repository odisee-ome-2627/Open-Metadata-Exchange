import Box from '@mui/material/Box';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { contentMaxWidth } from '@/shared/theme/tokens';
import { documentTitle, pageFor } from './navigation';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { SkipLink } from './SkipLink';
import { TabNav } from './TabNav';
import { usePageFocus } from './usePageFocus';

// Unique, because a CMS page may have its own element with the id main
const MAIN_ID = 'ome-main';

// Inside a CMS page the CMS shows its own header and footer, so the app shows none (#341).
// On its own, the footer can link to the site of the library (cmsUrl).
export type LayoutOptions = { embedded: true } | { embedded: false; cmsUrl?: string };

function Band({ children, border }: { children: ReactNode; border?: 'top' | 'bottom' }) {
  return (
    <Box
      sx={(theme) => ({
        backgroundColor: theme.palette.ome.surface,
        borderBlockStart: border === 'top' ? `1px solid ${theme.palette.ome.border}` : undefined,
        borderBlockEnd: border === 'bottom' ? `1px solid ${theme.palette.ome.border}` : undefined,
      })}
    >
      <Column>{children}</Column>
    </Box>
  );
}

function Column({ children }: { children: ReactNode }) {
  return <Box sx={{ maxWidth: contentMaxWidth, marginInline: 'auto', paddingInline: 5 }}>{children}</Box>;
}

// The title of the host page comes back when the app stops (mountOme's unmount)
function useRestoreTitleOnUnmount() {
  useLayoutEffect(() => {
    const hostTitle = document.title;
    return () => {
      document.title = hostTitle;
    };
  }, []);
}

export function AppLayout(options: LayoutOptions) {
  const { embedded } = options;
  const { pathname } = useLocation();
  const page = pageFor(pathname);
  const mainRef = useRef<HTMLElement>(null);
  const nodeHost = window.location.host;

  // First, so it keeps the title of the host page and not the one set below
  useRestoreTitleOnUnmount();
  // A layout effect runs before the effects of the page, so the error screen can still set its own title
  useLayoutEffect(() => {
    document.title = documentTitle(page.title);
  }, [page.title]);
  usePageFocus(mainRef, page.path);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: embedded ? undefined : '100vh' }}>
      <SkipLink targetId={MAIN_ID} />
      {!embedded && (
        <Band border="bottom">
          <SiteHeader nodeHost={nodeHost} />
        </Band>
      )}
      <Band border="bottom">
        <TabNav active={page.tab} />
      </Band>
      {/* A CMS page has its own main: one inside another confuses landmark navigation */}
      <Box
        component={embedded ? 'section' : 'main'}
        aria-label={embedded ? 'OME' : undefined}
        id={MAIN_ID}
        ref={mainRef}
        tabIndex={-1}
        sx={{ flex: 1, outline: 'none' }}
      >
        <Column>
          <Box sx={{ paddingBlockStart: 5, paddingBlockEnd: 7 }}>
            <Outlet />
          </Box>
        </Column>
      </Box>
      {!embedded && (
        <Band border="top">
          <SiteFooter nodeHost={nodeHost} cmsUrl={options.embedded ? undefined : options.cmsUrl} />
        </Band>
      )}
    </Box>
  );
}
