import { channelCount, resourceCount, type Channel } from '@/entities/channel';

export interface Library {
  name: string;
  channels: Channel[];
}

export type LibraryLookup =
  | { kind: 'found'; library: Library }
  // An old /microsite link names a channel: its library page is the one to show
  | { kind: 'moved'; name: string }
  | { kind: 'unknown' };

const byName = (a: Channel, b: Channel) => a.name.localeCompare(b.name);

export function findLibrary(channels: Channel[], segment: string): LibraryLookup {
  const own = channels.filter((channel) => channel.library === segment);
  if (own.length > 0) return { kind: 'found', library: { name: segment, channels: own.sort(byName) } };
  const channel = channels.find(({ slug }) => slug === segment);
  if (channel) return { kind: 'moved', name: channel.library };
  return { kind: 'unknown' };
}

export function libraryMeta({ channels }: Library): string {
  const resources = channels.reduce((sum, channel) => sum + channel.numCollections, 0);
  return `${channelCount(channels.length)} · ${resourceCount(resources)}`;
}
