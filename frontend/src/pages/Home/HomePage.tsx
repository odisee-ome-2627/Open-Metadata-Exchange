import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { loadErrorMessage } from '@/api';
import { ChannelCard, useChannels } from '@/entities/channel';
import { useResources } from '@/entities/resource';
import { routes, searchPath } from '@/shared/config/routes';
import { iconSize } from '@/shared/theme/tokens';
import { AppLink, Card, CardList, EmptyState, ErrorState, LoadingState, SearchField } from '@/shared/ui';
import { ResourceList } from '@/widgets/ResourceList';
import { learnAbout } from './learnAbout';

const NEW_RESOURCES = 3;
const CHANNELS = 3;
const NO_SEARCH = { query: '', channels: [] };

interface HomeSectionProps {
  title: string;
  more?: { label: string; to: string };
  children: ReactNode;
}

function HomeSection({ title, more, children }: HomeSectionProps) {
  const headingId = useId();
  return (
    <Stack component="section" spacing={4} aria-labelledby={headingId}>
      <Stack
        direction="row"
        spacing={4}
        sx={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}
      >
        <Typography variant="h2" id={headingId}>
          {title}
        </Typography>
        {more && <AppLink to={more.to}>{more.label}</AppLink>}
      </Stack>
      {children}
    </Stack>
  );
}

function NewResources() {
  const { data: result, isPending, error, refetch } = useResources(NO_SEARCH, NEW_RESOURCES);
  if (isPending) return <LoadingState title="Loading the newest resources…" />;
  if (!result) {
    return (
      <ErrorState
        title="The newest resources could not be loaded"
        message={loadErrorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  if (result.resources.length === 0) {
    return <EmptyState title="No resources yet" message="When a library shares a resource, it shows up here." />;
  }
  return <ResourceList result={result} titleAs="h3" />;
}

function NewestChannels() {
  const { data: channels, isPending, error, refetch } = useChannels();
  if (isPending) return <LoadingState title="Loading channels…" />;
  if (!channels) {
    return (
      <ErrorState
        title="The channels could not be loaded"
        message={loadErrorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  if (channels.length === 0) return <EmptyState title="No channels yet" />;
  return (
    <CardList inColumns>
      {channels.slice(0, CHANNELS).map((channel) => (
        <li key={channel.slug}>
          <ChannelCard channel={channel} titleAs="h3" />
        </li>
      ))}
    </CardList>
  );
}

function LearnAbout() {
  return (
    <HomeSection title="Learn about OME">
      {/* Four topics: a row of four or two rows of two, never three and one */}
      <CardList sx={{ gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
        {learnAbout.map(({ title, text, icon, links }) => (
          <li key={title}>
            <Card component="article" sx={{ blockSize: '100%' }}>
              <Stack spacing={2}>
                <Box aria-hidden sx={{ color: 'primary.main', '& svg': { fontSize: iconSize.lg } }}>
                  {icon}
                </Box>
                <Typography variant="h3">{title}</Typography>
                <Typography variant="body1" color="text.secondary">
                  {text}
                </Typography>
                {links.map(({ label, to }) => (
                  <AppLink key={label} to={to}>
                    {label}
                  </AppLink>
                ))}
              </Stack>
            </Card>
          </li>
        ))}
      </CardList>
    </HomeSection>
  );
}

export function HomePage() {
  const navigate = useNavigate();

  return (
    <Stack spacing={8}>
      <SearchField label="Search resources on OME" onSearch={(query) => navigate(searchPath({ query }))} />
      <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <Typography variant="overline" component="p" color="text.secondary">
          Just shared
        </Typography>
        <Typography variant="h1">What’s new in OME</Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxInlineSize: '40rem' }}>
          Add channels and resources to your library from the libraries sharing metadata on the Open Metadata Exchange
          (OME).
        </Typography>
      </Stack>
      <HomeSection title="New resources" more={{ label: 'All new resources', to: routes.search }}>
        <NewResources />
      </HomeSection>
      <HomeSection title="Channels" more={{ label: 'Explore all channels', to: routes.explore }}>
        <NewestChannels />
      </HomeSection>
      <LearnAbout />
    </Stack>
  );
}
