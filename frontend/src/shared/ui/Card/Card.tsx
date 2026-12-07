import Paper, { type PaperProps } from '@mui/material/Paper';
import type { ElementType } from 'react';

// The level of a card's title, one below the heading of the list it is in
export type CardHeading = 'h2' | 'h3';

export type CardProps = Omit<PaperProps, 'variant' | 'elevation'> & {
  component?: ElementType;
};

export function Card({ sx, ...props }: CardProps) {
  return <Paper variant="outlined" sx={[{ padding: 4 }, ...(Array.isArray(sx) ? sx : [sx])]} {...props} />;
}
