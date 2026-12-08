import NorthEast from '@mui/icons-material/NorthEast';
import Box from '@mui/material/Box';
import MuiButton from '@mui/material/Button';
import Link from '@mui/material/Link';
import { visuallyHidden } from '@mui/utils';
import type { ReactNode } from 'react';
import type { WebAddress } from '@/shared/lib';

interface ExternalLinkProps {
  href: WebAddress;
  children: ReactNode;
}

// A screen reader hears that the link opens a new tab, which the arrow shows
function NewTabNote() {
  return (
    <Box component="span" sx={visuallyHidden}>
      {' '}
      (new tab)
    </Box>
  );
}

// A link to a page outside OME, in a new tab, so the OME page stays open
export function ExternalLink({ href, children }: ExternalLinkProps) {
  return (
    <Link href={href} target="_blank" rel="noopener">
      {children}
      <NorthEast aria-hidden fontSize="inherit" sx={{ marginInlineStart: 0.5, verticalAlign: 'middle' }} />
      <NewTabNote />
    </Link>
  );
}

// The same, shaped as a secondary button, for the main action of a page
export function ExternalButtonLink({ href, children }: ExternalLinkProps) {
  return (
    <MuiButton
      component="a"
      href={href}
      target="_blank"
      rel="noopener"
      variant="outlined"
      color="primary"
      endIcon={<NorthEast aria-hidden />}
    >
      {children}
      <NewTabNote />
    </MuiButton>
  );
}
