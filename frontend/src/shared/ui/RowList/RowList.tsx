import Box, { type BoxProps } from '@mui/material/Box';
import { radius } from '@/shared/theme/tokens';

export type RowListProps = Omit<BoxProps<'ul'>, 'component' | 'role'>;

// One bordered list with a line between the rows. Each child must be an li.
export function RowList({ sx, ...props }: RowListProps) {
  return (
    <Box
      component="ul"
      // Safari drops the list role of a list without bullets
      role="list"
      sx={[
        {
          listStyle: 'none',
          margin: 0,
          padding: 0,
          border: 1,
          borderColor: 'divider',
          borderRadius: `${radius.lg}px`,
          backgroundColor: 'background.paper',
          overflow: 'hidden',
          '& > li + li': { borderBlockStart: (theme) => `1px solid ${theme.palette.divider}` },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    />
  );
}
