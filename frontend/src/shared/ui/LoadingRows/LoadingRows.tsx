import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import { visuallyHidden } from '@mui/utils';
import { radius, targetSize, tileSize } from '@/shared/theme/tokens';
import { ListRow } from '../ListRow/ListRow';
import { RowList } from '../RowList/RowList';

const BUTTON_WIDTH = 104;

export interface LoadingRowsProps {
  title: string;
  rows: number;
  // The lines of text of one row below its title, as in the rows that come
  lines: number;
}

// Rows of the same size as the ones that come, so the page does not jump when they arrive
export function LoadingRows({ title, rows, lines }: LoadingRowsProps) {
  const rowKeys = Array.from({ length: rows }, (_, index) => index);
  const lineKeys = Array.from({ length: lines }, (_, index) => index);
  return (
    <div role="status">
      <Box component="span" sx={visuallyHidden}>
        {title}
      </Box>
      <RowList aria-hidden>
        {rowKeys.map((row) => (
          <li key={row}>
            <ListRow
              tile={<Skeleton variant="rounded" width={tileSize.sm} height={tileSize.sm} />}
              action={
                <Skeleton
                  variant="rounded"
                  width={BUTTON_WIDTH}
                  height={targetSize}
                  sx={{ borderRadius: `${radius.md}px` }}
                />
              }
            >
              <Skeleton variant="text" width="60%" sx={{ typography: 'h3' }} />
              {lineKeys.map((line) => (
                <Skeleton key={line} variant="text" width="40%" sx={{ typography: 'body2' }} />
              ))}
            </ListRow>
          </li>
        ))}
      </RowList>
    </div>
  );
}
