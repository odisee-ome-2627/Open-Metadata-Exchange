import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router';
import { loadErrorMessage } from '@/api';
import { ChannelCard, channelCount, useChannels } from '@/entities/channel';
import { searchPath } from '@/shared/config/routes';
import { cardMinWidth } from '@/shared/theme/tokens';
import { EmptyState, ErrorState, LoadingState, PageHeader, SearchField } from '@/shared/ui';

function ChannelList() {
  const { data: channels, isPending, isError, error, refetch } = useChannels();
  const retry = () => void refetch();

  if (isPending) return <LoadingState title="Loading channels…" />;
  if (!channels) {
    return <ErrorState title="The channels could not be loaded" message={loadErrorMessage(error)} onRetry={retry} />;
  }
  if (channels.length === 0) {
    return (
      <EmptyState
        title="No channels yet"
        message="When a library shares a channel on the exchange, it shows up here."
      />
    );
  }
  return (
    <Stack spacing={4}>
      {isError && (
        <ErrorState title="The list could not be refreshed" message={loadErrorMessage(error)} onRetry={retry} />
      )}
      <Typography variant="body2" color="text.secondary">
        {channelCount(channels.length)}
      </Typography>
      <Box
        component="ul"
        // Safari drops the list role of a list without bullets
        role="list"
        sx={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'grid',
          gap: 4,
          gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardMinWidth}px), 1fr))`,
        }}
      >
        {channels.map((channel) => (
          <li key={channel.slug}>
            <ChannelCard channel={channel} />
          </li>
        ))}
      </Box>
    </Stack>
  );
}

export function ExplorePage() {
  const navigate = useNavigate();

  return (
    <Stack spacing={6}>
      <PageHeader
        title="Explore channels"
        description="Every channel on the exchange. A channel is one library's feed of resources."
      />
      <SearchField label="Search resources on OME" onSearch={(query) => navigate(searchPath(query))} />
      <ChannelList />
    </Stack>
  );
}
