import Box from '@mui/material/Box';
import { type ReactNode, useEffect, useRef } from 'react';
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

export interface LayoutOptions {
  // Inside a CMS page: the CMS shows its own header and footer, so the app shows none (#341)
  embedded: boolean;
  cmsUrl?: string;
}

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

export function AppLayout({ embedded, cmsUrl }: LayoutOptions) {
  const { pathname } = useLocation();
  const page = pageFor(pathname);
  const mainRef = useRef<HTMLElement>(null);
  const nodeHost = window.location.host;

  useEffect(() => {
    document.title = documentTitle(page.title);
  }, [page.title]);
  usePageFocus(mainRef);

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
      <Box component="main" id={MAIN_ID} ref={mainRef} tabIndex={-1} sx={{ flex: 1, outline: 'none' }}>
        <Column>
          <Box sx={{ paddingBlockStart: 5, paddingBlockEnd: 7 }}>
            <Outlet />
          </Box>
        </Column>
      </Box>
      {!embedded && (
        <Band border="top">
          <SiteFooter nodeHost={nodeHost} cmsUrl={cmsUrl} />
        </Band>
      )}
    </Box>
  );
}
