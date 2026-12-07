import { generatePath } from 'react-router';
import type { Schemas } from '@/api';
import { routes, type SearchState } from '@/shared/config/routes';

export type Resource = Schemas['ResourceDetailData'];

export interface ChannelOption {
  slug: string;
  // As the API gives it: the description of the newsgroup
  name: string;
  count: number;
}

export interface SearchResult {
  resources: Resource[];
  // Every match, also those past the page size
  total: number;
  channels: ChannelOption[];
}

const SEARCH_URL = '/api/imls/v2/resources/';
const CHANNEL_FILTER = 'channel';
const UPDATED = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function searchRequest(
  { query, channels }: SearchState,
  perPage?: number,
): { url: string; params: URLSearchParams } {
  const params = new URLSearchParams({ 'f.search': query });
  channels.forEach((channel) => params.append('channel', channel));
  if (perPage) params.set('per_page', String(perPage));
  return { url: SEARCH_URL, params };
}

// Without its channel filter the answer comes from the channel route of the API, not from a search
export function searchResultOf(answer: Schemas['ChannelResourcesResponse']): SearchResult {
  const { items, filters, pagination } = answer.resources;
  const channelFilter = filters.find(({ keyword }) => keyword === CHANNEL_FILTER);
  if (!channelFilter) throw new Error('The search answer has no channel filter');
  return {
    resources: items,
    total: pagination.count,
    channels: channelFilter.items.map(({ slug, name, numResources }) => ({ slug, name, count: numResources })),
  };
}

export function resourcePath({ channel, id }: Pick<Resource, 'channel' | 'id'>): string {
  return generatePath(routes.resource, { channel, id: String(id) });
}

export function updatedOn(timestamp: string): string {
  return `Updated ${UPDATED.format(new Date(timestamp))}`;
}

export function resultSummary(total: number, shown: number, query: string): string {
  const resources = total === 1 ? '1 resource' : `${total} resources`;
  const count = shown < total ? `${shown} of ${resources}` : resources;
  return query ? `${count} for “${query}”` : count;
}

export interface SearchProgress {
  query: string;
  result: SearchResult | undefined;
  // Still loading, also while the results of the previous search stay on screen
  searching: boolean;
}

// The text of the one status line of Search: a failed search has its own alert
export function searchStatus({ query, result, searching }: SearchProgress): string {
  if (searching) return 'Searching…';
  if (!result) return '';
  return resultSummary(result.total, result.resources.length, query);
}
