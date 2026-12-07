import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { visuallyHidden } from '@mui/utils';
import { useId } from 'react';
import { Navigate, useParams } from 'react-router';
import { loadErrorMessage } from '@/api';
import { displayName, resourceCount, useChannels, useNodeLibrary, type NodeLibrary } from '@/entities/channel';
import { useResources } from '@/entities/resource';
import { channelPath, LIBRARY_SECTIONS, myLibraryPath, routes, type LibrarySection } from '@/shared/config/routes';
import { AppLink, EmptyState, ErrorState, LoadingRows, PageHeader, TabLinks } from '@/shared/ui';
import { ResourceList } from '@/widgets/ResourceList';
import { librarySectionOf, sectionLabel } from './librarySections';

const SHARED_ROWS = 10;
const LOADING_ROWS = 3;

function SavedSection() {
  return (
    <EmptyState
      title="Your saved resources will show here"
      message="This node does not keep a list of what it saved yet. That comes in a next version of OME. Until then, Saved on a resource links to its item in your library."
      action={<AppLink to={routes.search}>Search for resources</AppLink>}
    />
  );
}

function SubscribedSection() {
  return (
    <EmptyState
      title="No subscriptions yet"
      message="Subscribing to a channel comes in a next version of OME. Until then, Explore shows every channel and its newest resources."
      action={<AppLink to={routes.explore}>Explore channels</AppLink>}
    />
  );
}

function SharedSection({ library }: { library: NodeLibrary }) {
  const {
    data: result,
    isPending,
    error,
    refetch,
  } = useResources({ query: '', channels: [library.channel], subjects: [], sort: 'newest', page: 1 }, SHARED_ROWS);
  const { data: channels } = useChannels();
  const channel = channels?.find(({ slug }) => slug === library.channel);
  const channelName = channel ? displayName(channel) : library.channel;

  if (isPending) return <LoadingRows title="Loading what your library shares…" rows={LOADING_ROWS} lines={2} />;
  if (!result) {
    return (
      <ErrorState
        title="What your library shares could not be loaded"
        message={loadErrorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  if (result.resources.length === 0) {
    return (
      <EmptyState
        title="Your library shares nothing yet"
        message={`What ${library.name} publishes in ${channelName} shows here.`}
      />
    );
  }
  return (
    <Stack spacing={4}>
      <Typography variant="body2" color="text.secondary">
        {resourceCount(result.total)} shared in {channelName}
      </Typography>
      <ResourceList result={result} titleAs="h3" withChannel={false} withSave={false} />
      {result.total > result.resources.length && (
        <AppLink to={channelPath(library.channel)}>See every resource in {channelName}</AppLink>
      )}
    </Stack>
  );
}

function SharedSectionLoader() {
  const { data: library, isPending, error, refetch } = useNodeLibrary();
  if (isPending) return <LoadingRows title="Loading what your library shares…" rows={LOADING_ROWS} lines={2} />;
  if (!library) {
    return (
      <ErrorState
        title="What your library shares could not be loaded"
        message={loadErrorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  return <SharedSection library={library} />;
}

function SectionContent({ section }: { section: LibrarySection }) {
  switch (section) {
    case 'saved':
      return <SavedSection />;
    case 'subscribed':
      return <SubscribedSection />;
    case 'shared':
      return <SharedSectionLoader />;
    default: {
      const unhandled: never = section;
      return unhandled;
    }
  }
}

function MyLibrarySection({ section }: { section: LibrarySection }) {
  const { data: library } = useNodeLibrary();
  const panelId = useId();
  const links = LIBRARY_SECTIONS.map((key) => ({
    key,
    label: sectionLabel(key, library?.name),
    to: myLibraryPath(key),
  }));
  const owner = library?.name ?? 'Your library';

  return (
    <Stack spacing={5}>
      <PageHeader
        title="My Library"
        description={`What ${owner} saved from OME, the channels it follows and what it shares.`}
      />
      <TabLinks label="My Library" links={links} active={section} />
      <Stack component="section" aria-labelledby={panelId} spacing={4}>
        {/* The tab above shows the name: the heading names the section for a screen reader */}
        <Typography variant="h2" id={panelId} sx={visuallyHidden}>
          {sectionLabel(section, library?.name)}
        </Typography>
        <SectionContent section={section} />
      </Stack>
    </Stack>
  );
}

export function MyLibraryPage() {
  const { section: segment } = useParams();
  if (segment === undefined) return <Navigate to={myLibraryPath('saved')} replace />;
  const section = librarySectionOf(segment);
  if (!section) {
    return (
      <EmptyState
        titleAs="h1"
        title="My Library has no such page"
        action={<AppLink to={myLibraryPath('saved')}>Open My Library</AppLink>}
      />
    );
  }
  if (section !== segment) return <Navigate to={myLibraryPath(section)} replace />;
  return <MyLibrarySection section={section} />;
}
