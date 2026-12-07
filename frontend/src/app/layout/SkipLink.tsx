import Link from '@mui/material/Link';
import { visuallyHidden } from '@mui/utils';
import type { MouseEvent } from 'react';
import { focusRing } from '@/shared/theme';

// Hidden until it gets focus. It moves focus itself, so the URL and the router stay as they are.
export function SkipLink({ targetId }: { targetId: string }) {
  function skip(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    document.getElementById(targetId)?.focus();
  }

  return (
    <Link
      href={`#${targetId}`}
      onClick={skip}
      sx={(theme) => ({
        '&:not(:focus)': visuallyHidden,
        alignSelf: 'flex-start',
        padding: theme.spacing(3, 4),
        backgroundColor: theme.palette.ome.surface,
        ...theme.typography.subtitle1,
        '&:focus': focusRing,
      })}
    >
      Skip to content
    </Link>
  );
}
