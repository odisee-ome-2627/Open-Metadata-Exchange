import type { Schemas } from '@/api';
import { tile } from '@/shared/theme/tokens';

export type Channel = Schemas['ChannelSummaryData'];
type ExploreItem = Schemas['ExploreSection']['data'][number];

const CHANNEL_SECTION = 'Microsites';

function isChannel(item: ExploreItem): item is Channel {
  return 'slug' in item;
}

// The node always sends the channel section, also without channels. Without it the API changed,
// which must show as an error and not as a node without channels.
export function channelsOf(summary: Schemas['ExploreSummary']): Channel[] {
  const section = summary.sections.find(({ type }) => type === CHANNEL_SECTION);
  if (!section) throw new Error(`The Explore answer has no ${CHANNEL_SECTION} section`);
  if (!section.data.every(isChannel))
    throw new Error(`The ${CHANNEL_SECTION} section holds items that are not channels`);
  return section.data;
}

export function resourceCount(count: number): string {
  if (count === 0) return 'No resources yet';
  if (count === 1) return '1 resource';
  return `${count} resources`;
}

export function channelCount(count: number): string {
  return count === 1 ? '1 channel' : `${count} channels`;
}

// The API gives the description of the newsgroup as its name, often followed by the URL of the
// source. In the name of the card link, a screen reader would read that address too.
export function displayName({ name, slug }: Pick<Channel, 'name' | 'slug'>): string {
  return name.replace(/\s*https?:\/\/\S+/g, '').trim() || slug;
}

// From the slug, because every name of the API starts with the same words, such as "Metadata from"
export function initials(slug: string): string {
  const name = slug.slice(slug.lastIndexOf('.') + 1);
  const [first = '', second] = name.split(/[_-]+/).filter(Boolean);
  if (!second) return first.slice(0, 2).toUpperCase();
  return (first.charAt(0) + second.charAt(0)).toUpperCase();
}

// The same channel keeps the same color on every page and every node
export function tileOf(slug: string): (typeof tile)[number] {
  const sum = [...slug].reduce((total, character) => total + character.charCodeAt(0), 0);
  return tile[sum % tile.length] ?? tile[0];
}
