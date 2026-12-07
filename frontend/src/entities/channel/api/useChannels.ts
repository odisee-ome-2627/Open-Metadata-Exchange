import { useQuery } from '@tanstack/react-query';
import { useApiClient, type Schemas } from '@/api';
import { channelsOf, nodeLibraryOf } from '../model/channel';

// One request for both hooks: they read different parts of the same answer
function useExploreSummary<Result>(select: (summary: Schemas['ExploreSummary']) => Result) {
  const client = useApiClient();
  return useQuery({
    queryKey: ['explore-summary'],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<Schemas['ExploreSummary']>('/api/imls/v2/explore-oer-exchange/', { signal });
      return data;
    },
    select,
  });
}

export function useChannels() {
  return useExploreSummary(channelsOf);
}

export function useNodeLibrary() {
  return useExploreSummary(nodeLibraryOf);
}
