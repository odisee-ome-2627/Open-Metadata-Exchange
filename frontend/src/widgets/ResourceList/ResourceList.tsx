import { ChannelLogo, displayName } from '@/entities/channel';
import { ResourceCard, type ResourceCardProps, type SearchResult } from '@/entities/resource';
import { CardList } from '@/shared/ui';

export interface ResourceListProps {
  result: SearchResult;
  titleAs: ResourceCardProps['titleAs'];
}

export function ResourceList({ result, titleAs }: ResourceListProps) {
  const names = new Map(result.channels.map(({ slug, name }) => [slug, displayName({ slug, name })]));
  return (
    <CardList>
      {result.resources.map((resource) => (
        <li key={`${resource.channel}/${resource.id}`}>
          <ResourceCard
            resource={resource}
            channelName={names.get(resource.channel) ?? resource.channel}
            titleAs={titleAs}
            visual={<ChannelLogo channel={{ slug: resource.channel, logo: resource.thumbnail }} />}
          />
        </li>
      ))}
    </CardList>
  );
}
