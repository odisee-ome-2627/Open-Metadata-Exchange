import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiClient, type Schemas } from '@/api';
import type { SearchState } from '@/shared/config/routes';
import { searchRequest, searchResultOf } from '../model/resource';

// An empty query gives the newest resources of the selected channels, or of every channel
export function useResources(search: SearchState, perPage?: number) {
  const client = useApiClient();
  return useQuery({
    queryKey: ['resources', search.query, search.channels, perPage],
    queryFn: async ({ signal }) => {
      const { url, params } = searchRequest(search, perPage);
      const { data } = await client.get<Schemas['ChannelResourcesResponse']>(url, { params, signal });
      return searchResultOf(data);
    },
    // Keeps the last results on screen while a new search or filter loads
    placeholderData: keepPreviousData,
  });
}
