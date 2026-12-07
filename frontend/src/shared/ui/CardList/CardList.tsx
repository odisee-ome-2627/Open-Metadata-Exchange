import Box, { type BoxProps } from '@mui/material/Box';
import { cardMinWidth } from '@/shared/theme/tokens';

export type CardListProps = Omit<BoxProps<'ul'>, 'component' | 'role'> & {
  // As many columns as fit, else one card per row
  inColumns?: boolean;
};

// A list of cards without bullets, one li per card
export function CardList({ inColumns = false, sx, ...props }: CardListProps) {
  return (
    <Box
      component="ul"
      // Safari drops the list role of a list without bullets
      role="list"
      sx={[
        { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 },
        inColumns && { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardMinWidth}px), 1fr))` },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    />
  );
}
