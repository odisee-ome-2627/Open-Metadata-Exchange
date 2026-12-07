import { useQuery } from '@tanstack/react-query';
import { useApiClient, type Schemas } from '@/api';
import { channelsOf } from '../model/channel';

export function useChannels() {
  const client = useApiClient();
  return useQuery({
    queryKey: ['channels'],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<Schemas['ExploreSummary']>('/api/imls/v2/explore-oer-exchange/', { signal });
      return channelsOf(data);
    },
  });
}
