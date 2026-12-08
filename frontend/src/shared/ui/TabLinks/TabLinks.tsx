import Box from '@mui/material/Box';
import { Link as RouterLink } from 'react-router';
import { focusRing } from '@/shared/theme';

const ACTIVE_LINE = 3;

export interface TabLink<Key extends string> {
  key: Key;
  label: string;
  to: string;
}

export interface TabLinksProps<Key extends string> {
  label: string;
  links: readonly TabLink<Key>[];
  active: NoInfer<Key> | null;
  // The URL of the current page. When it differs from the active link, that link gets aria-current="true"
  // (the page is inside its section) instead of "page". Leave it out when an active link is always the page.
  currentPath?: string;
}

function currentOf(to: string, currentPath: string | undefined): 'page' | 'true' {
  return currentPath === undefined || currentPath === to ? 'page' : 'true';
}

// Tabs that are links, each to a page with its own URL, so the browser history and a bookmark work
export function TabLinks<Key extends string>({ label, links, active, currentPath }: TabLinksProps<Key>) {
  return (
    <Box component="nav" aria-label={label} sx={{ overflowX: 'auto' }}>
      <Box component="ul" sx={{ display: 'flex', gap: 1, margin: 0, padding: 0, listStyle: 'none' }}>
        {links.map(({ key, label: linkLabel, to }) => (
          <li key={key}>
            <Box
              component={RouterLink}
              to={to}
              aria-current={key === active ? currentOf(to, currentPath) : undefined}
              sx={(theme) => ({
                display: 'flex',
                alignItems: 'center',
                minHeight: theme.spacing(7),
                paddingInline: 3,
                ...theme.typography.subtitle1,
                whiteSpace: 'nowrap',
                textDecoration: 'none',
                color: theme.palette.ome.textMuted,
                borderBlockEnd: `${ACTIVE_LINE}px solid transparent`,
                '&:hover': { backgroundColor: theme.palette.ome.surfaceMuted, color: theme.palette.ome.text },
                // Inside the tab: the scrolling nav would clip a ring outside it
                '&:focus-visible': { ...focusRing, outlineOffset: -2 },
                '&[aria-current]': {
                  color: theme.palette.ome.text,
                  borderBlockEndColor: theme.palette.ome.brand,
                },
              })}
            >
              {linkLabel}
            </Box>
          </li>
        ))}
      </Box>
    </Box>
  );
}
