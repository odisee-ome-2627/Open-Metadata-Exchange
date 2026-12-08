import { channelCount, resourceCount, type Channel } from '@/entities/channel';

export interface Library {
  name: string;
  channels: readonly [Channel, ...Channel[]];
}

export type LibraryMatch =
  | { kind: 'found'; library: Library }
  // An old /microsite link names a channel: its library page is the one to show
  | { kind: 'moved'; name: string };

const byName = (a: Channel, b: Channel) => a.name.localeCompare(b.name);

// A typed or shared link can differ in case or spaces: it moves to the name as the node writes it
function sameName(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'base' }) === 0;
}

export function findLibrary(channels: Channel[], segment: string): LibraryMatch | null {
  if (!segment.trim()) return null;
  const [first, ...rest] = channels.filter((channel) => channel.library === segment).sort(byName);
  if (first) return { kind: 'found', library: { name: segment, channels: [first, ...rest] } };
  const library = channels.find((channel) => channel.library.trim() && sameName(channel.library, segment))?.library;
  if (library) return { kind: 'moved', name: library };
  const channel = channels.find(({ slug }) => sameName(slug, segment));
  if (channel?.library.trim()) return { kind: 'moved', name: channel.library };
  return null;
}

export function libraryMeta({ channels }: Library): string {
  const resources = channels.reduce((sum, channel) => sum + channel.numCollections, 0);
  return `${channelCount(channels.length)} · ${resourceCount(resources)}`;
}
