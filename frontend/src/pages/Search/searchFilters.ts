import { displayName } from '@/entities/channel';
import type { SearchResult } from '@/entities/resource';
import type { SearchSort, SearchState } from '@/shared/config/routes';
import type { FilterOption, SelectOption } from '@/shared/ui';

export const sortOptions: SelectOption<SearchSort>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A to Z' },
];

export function channelOptions(result: SearchResult | undefined): FilterOption[] {
  return (result?.channels ?? []).map((channel) => ({
    value: channel.slug,
    label: displayName(channel),
    count: channel.count,
  }));
}

export function subjectOptions(result: SearchResult | undefined): FilterOption[] {
  return (result?.subjects ?? []).map(({ name, count }) => ({ value: name, label: name, count }));
}

export interface ActiveFilterItem {
  key: string;
  label: string;
  // The search without this filter
  without: SearchState;
}

export function activeFilters(search: SearchState, result: SearchResult | undefined): ActiveFilterItem[] {
  const names = new Map(channelOptions(result).map(({ value, label }) => [value, label]));
  const channels = search.channels.map((slug) => ({
    key: `channel:${slug}`,
    label: names.get(slug) ?? slug,
    without: { ...search, page: 1, channels: search.channels.filter((other) => other !== slug) },
  }));
  const subjects = search.subjects.map((subject) => ({
    key: `subject:${subject}`,
    label: subject,
    without: { ...search, page: 1, subjects: search.subjects.filter((other) => other !== subject) },
  }));
  return [...channels, ...subjects];
}

export function withoutFilters(search: SearchState): SearchState {
  return { ...search, channels: [], subjects: [], page: 1 };
}
