import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '../Button/Button';

export interface FilterPanelProps {
  // How many filters are set, shown on the button on a phone. The sort does not count.
  activeCount: number;
  children: ReactNode;
}

function filterButtonLabel(activeCount: number, open: boolean): string {
  if (open) return 'Hide filters';
  return activeCount > 0 ? `Filters (${activeCount})` : 'Filters';
}

// On a phone the filters are behind a button, so the results come first
export function FilterPanel({ activeCount, children }: FilterPanelProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <Stack spacing={4} useFlexGap>
      <Box sx={{ display: { md: 'none' } }}>
        <Button variant="secondary" fullWidth aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {filterButtonLabel(activeCount, open)}
        </Button>
      </Box>
      <Box id={id} sx={{ display: { xs: open ? 'block' : 'none', md: 'block' } }}>
        {children}
      </Box>
    </Stack>
  );
}
