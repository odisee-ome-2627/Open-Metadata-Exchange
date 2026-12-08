import type { Channel } from '@/entities/channel';

export type ChannelLookup =
  { kind: 'found'; channel: Channel } | { kind: 'loading' } | { kind: 'failed' } | { kind: 'missing' };

interface ListState {
  isFetching: boolean;
  isError: boolean;
}

// A cached list can be older than the link, so it only says "missing" once it is fresh
export function lookUpChannel(
  channels: Channel[] | undefined,
  slug: string,
  { isFetching, isError }: ListState,
): ChannelLookup {
  const channel = channels?.find((known) => known.slug === slug);
  if (channel) return { kind: 'found', channel };
  if (isFetching) return { kind: 'loading' };
  if (isError) return { kind: 'failed' };
  if (!channels) return { kind: 'loading' };
  return { kind: 'missing' };
}
