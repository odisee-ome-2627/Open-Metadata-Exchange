import { channelCount, resourceCount, type Channel, type NodeLibrary } from '@/entities/channel';

export interface Library {
  name: string;
  channels: readonly [Channel, ...Channel[]];
}

export type LibraryMatch =
  | { kind: 'found'; library: Library }
  // The segment is a channel slug from an old /microsite link, or a library name in other case or
  // spacing: redirect to the library name as the node writes it
  | { kind: 'moved'; name: string };

const byName = (a: Channel, b: Channel) => a.name.localeCompare(b.name);

// A typed or shared link can differ from the node in case, accents or leading and trailing spaces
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

// By its channel, as the name of the node may differ from the library name on its channels
export function isNodeLibrary({ channels }: Library, node: NodeLibrary | undefined): boolean {
  return channels.some(({ slug }) => slug === node?.channel);
}

export function libraryMeta({ channels }: Library): string {
  const resources = channels.reduce((sum, channel) => sum + channel.numCollections, 0);
  return `${channelCount(channels.length)} · ${resourceCount(resources)}`;
}
