import Box from '@mui/material/Box';
import type { Breakpoint } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { transition } from '@/shared/theme';
import { motion } from '@/shared/theme/tokens';

export interface CollapsibleProps {
  id: string;
  open: boolean;
  closesBelow: Breakpoint;
  children: ReactNode;
}

export function Collapsible({ id, open, closesBelow, children }: CollapsibleProps) {
  // Hidden when closed, so its links cannot be focused, but only after the slide, which would else not show
  const visibilityDelay = open ? 0 : motion.slow;
  return (
    <Box
      id={id}
      sx={(theme) => ({
        display: 'grid',
        gridTemplateRows: '1fr',
        [theme.breakpoints.down(closesBelow)]: {
          gridTemplateRows: open ? '1fr' : '0fr',
          visibility: open ? 'visible' : 'hidden',
          transition: `${transition(['grid-template-rows'], motion.slow)}, visibility 0s linear ${visibilityDelay}ms`,
        },
      })}
    >
      {/* Room for the focus rings, which the clip would cut off at the edges */}
      <Box sx={{ overflow: 'hidden', minBlockSize: 0, margin: -1, padding: 1 }}>{children}</Box>
    </Box>
  );
}
