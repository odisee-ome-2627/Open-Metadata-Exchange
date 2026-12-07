import Box from '@mui/material/Box';
import { Link as RouterLink } from 'react-router';
import { focusRing } from '@/shared/theme';
import { type TabKey, tabs } from './navigation';

const ACTIVE_LINE = 3;

// The active tab also gets a line under it, so it does not rely on colour alone.
export function TabNav({ active }: { active: TabKey | null }) {
  return (
    <Box component="nav" aria-label="Main" sx={{ overflowX: 'auto' }}>
      <Box component="ul" sx={{ display: 'flex', gap: 1, margin: 0, padding: 0, listStyle: 'none' }}>
        {tabs.map(({ key, label, to }) => (
          <li key={key}>
            <Box
              component={RouterLink}
              to={to}
              aria-current={key === active ? 'page' : undefined}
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
                '&[aria-current="page"]': {
                  color: theme.palette.ome.text,
                  borderBlockEndColor: theme.palette.ome.brand,
                },
              })}
            >
              {label}
            </Box>
          </li>
        ))}
      </Box>
    </Box>
  );
}
