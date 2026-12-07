import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { shortDate } from '@/shared/lib';
import { ListRow, RowTitle, TagList, type CardHeading } from '@/shared/ui';
import { resourcePath, type Resource } from '../model/resource';

const ABSTRACT_LINES = 2;
const MOST_SUBJECTS = 3;

export interface ResourceRowProps {
  resource: Resource;
  channelName: string;
  tile: ReactNode;
  titleAs?: CardHeading;
  action?: ReactNode;
}

// One link per row: the channel is in the text, its page is one click further on the resource page
export function ResourceRow({ resource, channelName, tile, titleAs = 'h2', action }: ResourceRowProps) {
  return (
    <ListRow tile={tile} action={action}>
      <RowTitle to={resourcePath(resource)} titleAs={titleAs}>
        {resource.title}
      </RowTitle>
      <Typography variant="body2" color="text.secondary">
        {channelName} · {shortDate(resource.timestamp)}
      </Typography>
      {resource.abstract && (
        <Typography
          variant="body1"
          sx={{
            // A phone shows the title and subjects only, so more rows fit on the screen
            display: { xs: 'none', sm: '-webkit-box' },
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: ABSTRACT_LINES,
            overflow: 'hidden',
          }}
        >
          {resource.abstract}
        </Typography>
      )}
      <TagList label="Subjects" labels={resource.subjects.slice(0, MOST_SUBJECTS)} />
    </ListRow>
  );
}
