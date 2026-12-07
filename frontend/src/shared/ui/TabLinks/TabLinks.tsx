import Box from '@mui/material/Box';
import { Link as RouterLink } from 'react-router';
import { focusRing } from '@/shared/theme';

const ACTIVE_LINE = 3;

export interface TabLink<Key extends string> {
  key: Key;
  label: string;
  to: string;
  count?: number;
}

export interface TabLinksProps<Key extends string> {
  // Names the nav, so a page with two of them can tell them apart
  label: string;
  links: readonly TabLink<Key>[];
  active: Key | null;
}

// Tabs that are links, each to a page with its own URL, so the browser history and a bookmark work
export function TabLinks<Key extends string>({ label, links, active }: TabLinksProps<Key>) {
  return (
    <Box component="nav" aria-label={label} sx={{ overflowX: 'auto' }}>
      <Box component="ul" sx={{ display: 'flex', gap: 1, margin: 0, padding: 0, listStyle: 'none' }}>
        {links.map(({ key, label: linkLabel, to, count }) => (
          <li key={key}>
            <Box
              component={RouterLink}
              to={to}
              aria-current={key === active ? 'page' : undefined}
              sx={(theme) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 2,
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
                '&[aria-current="page"]': {
                  color: theme.palette.ome.text,
                  borderBlockEndColor: theme.palette.ome.brand,
                },
              })}
            >
              {linkLabel}
              {count !== undefined && (
                <Box component="span" sx={{ typography: 'body2', color: 'text.secondary' }}>
                  {count}
                </Box>
              )}
            </Box>
          </li>
        ))}
      </Box>
    </Box>
  );
}
