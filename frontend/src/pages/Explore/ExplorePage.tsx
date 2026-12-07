import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { loadErrorMessage } from '@/api';
import { ChannelCard, channelCount, useChannels } from '@/entities/channel';
import { CardList, EmptyState, ErrorState, LoadingState, PageHeader } from '@/shared/ui';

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
      <CardList inColumns>
        {channels.map((channel) => (
          <li key={channel.slug}>
            <ChannelCard channel={channel} />
          </li>
        ))}
      </CardList>
    </Stack>
  );
}

export function ExplorePage() {
  return (
    <Stack spacing={6}>
      <PageHeader
        title="Explore channels"
        description="Every channel on the exchange. A channel is one library's feed of resources."
      />
      <ChannelList />
    </Stack>
  );
}
