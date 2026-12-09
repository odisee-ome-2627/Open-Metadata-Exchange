import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { retryUnlessNoDatabase, useApiClient, type Schemas } from '@/api';
import { searchResultOf } from '@/entities/resource';

export function useSavedResources(page: number, perPage: number) {
  const client = useApiClient();
  return useQuery({
    queryKey: ['saved', page, perPage],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<Schemas['ChannelResourcesResponse']>('/api/imls/v2/resources/saved', {
        params: { page, per_page: perPage },
        signal,
      });
      return searchResultOf(data);
    },
    placeholderData: keepPreviousData,
    retry: retryUnlessNoDatabase,
  });
}
