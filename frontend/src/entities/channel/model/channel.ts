import { generatePath } from 'react-router';
import type { Schemas } from '@/api';
import { routes } from '@/shared/config/routes';
import { tile } from '@/shared/theme/tokens';

export type Channel = Schemas['ChannelSummaryData'];
type ExploreItem = Schemas['ExploreSection']['data'][number];

// The API gives every channel the id 0. The channel page of #344 drops the id from its URL.
const CHANNEL_ID = '0';
const CHANNEL_SECTION = 'Microsites';

function isChannel(item: ExploreItem): item is Channel {
  return 'slug' in item;
}

export function channelsOf(summary: Schemas['ExploreSummary']): Channel[] {
  return summary.sections
    .filter((section) => section.type === CHANNEL_SECTION)
    .flatMap((section) => section.data.filter(isChannel));
}

export function channelPath(slug: string): string {
  return generatePath(routes.channelPage, { name: slug, id: CHANNEL_ID });
}

export function resourceCount(count: number): string {
  if (count === 0) return 'No resources yet';
  if (count === 1) return '1 resource';
  return `${count} resources`;
}

export function channelCount(count: number): string {
  return count === 1 ? '1 channel' : `${count} channels`;
}

// The API gives the description of the newsgroup as its name, often with the address of the source.
// A link inside the name of a link would read as a second link.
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

// The same channel keeps the same colour on every page and every node
export function tileOf(slug: string): (typeof tile)[number] {
  const sum = [...slug].reduce((total, character) => total + character.charCodeAt(0), 0);
  return tile[sum % tile.length] ?? tile[0];
}
