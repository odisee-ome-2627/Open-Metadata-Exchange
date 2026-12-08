import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '../Button/Button';

export interface FilterPanelProps {
  // The text of the button on a phone, such as "Filters and sort (1)"
  label: string;
  children: ReactNode;
}

// On a phone the filters are behind a button, so the results come first
export function FilterPanel({ label, children }: FilterPanelProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <Stack spacing={4} useFlexGap>
      <Box sx={{ display: { md: 'none' } }}>
        <Button variant="secondary" fullWidth aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? `Hide ${label.charAt(0).toLowerCase()}${label.slice(1)}` : label}
        </Button>
      </Box>
      <Box id={id} sx={{ display: { xs: open ? 'block' : 'none', md: 'block' } }}>
        {children}
      </Box>
    </Stack>
  );
}
