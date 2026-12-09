import Check from '@mui/icons-material/Check';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { displayName, useIsNodeChannel, type Channel } from '@/entities/channel';
import { Button } from '@/shared/ui';
import { useSubscribe } from '../api/subscriptions';
import { buttonName, buttonText, doneMessage, type SubscribeState } from '../model/subscribeState';

function StatusLine({ state }: { state: SubscribeState }) {
  const failed = state.kind === 'failed';
  return (
    <Typography
      role={failed ? 'alert' : 'status'}
      variant="body2"
      color={failed ? 'error' : 'text.secondary'}
      sx={{ maxInlineSize: '28ch' }}
    >
      {state.kind === 'done' && doneMessage(state.subscribed)}
      {failed && state.message}
    </Typography>
  );
}

export function SubscribeButton({ channel }: { channel: Pick<Channel, 'name' | 'slug' | 'subscribed'> }) {
  const nodeChannel = useIsNodeChannel(channel.slug);
  const { state, setSubscribed } = useSubscribe(channel.slug);
  if (nodeChannel) return null;

  const subscribed = Boolean(channel.subscribed);
  const pending = state.kind === 'pending';
  return (
    <Stack spacing={1} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
      <Button
        variant={subscribed ? 'primary' : 'secondary'}
        startIcon={subscribed ? <Check aria-hidden /> : undefined}
        onClick={pending ? undefined : () => setSubscribed(!subscribed)}
        // Not disabled: a disabled button drops the keyboard focus while it waits
        aria-disabled={pending}
        aria-label={buttonName(subscribed, state, displayName(channel))}
      >
        {buttonText(subscribed, state)}
      </Button>
      <StatusLine state={state} />
    </Stack>
  );
}
