import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useRef } from 'react';
import { useSearchParams } from 'react-router';
import { isNoDatabase, loadErrorMessage } from '@/api';
import { useSavedResources } from '@/features/SaveResource';
import { myLibraryPath, pageOf, routes } from '@/shared/config/routes';
import { counted } from '@/shared/lib';
import { AppLink, EmptyState, ErrorState, LoadingRows, Pagination } from '@/shared/ui';
import { ResourceList } from '@/widgets/ResourceList';

const SAVED_ROWS = 10;
const LOADING_ROWS = 3;

export function SavedSection() {
  const [params] = useSearchParams();
  const page = pageOf(params);
  const statusRef = useRef<HTMLElement>(null);
  const { data: result, isPending, isError, error, refetch } = useSavedResources(page, SAVED_ROWS);
  const retry = () => void refetch();

  if (isPending) return <LoadingRows title="Loading your saved resources…" rows={LOADING_ROWS} lines={2} />;
  if (!result) {
    if (isNoDatabase(error)) {
      return (
        <EmptyState
          title="Saving is off on this node"
          message="This node cannot keep a list of saved resources. Ask the administrator of the node to add its database."
        />
      );
    }
    return (
      <ErrorState title="Your saved resources could not be loaded" message={loadErrorMessage(error)} onRetry={retry} />
    );
  }
  if (result.total === 0) {
    return (
      <EmptyState
        title="Nothing saved yet"
        message="Save a resource to add it to your library. It shows here, with a link to its item in your library."
        action={<AppLink to={routes.search}>Search for resources</AppLink>}
      />
    );
  }
  return (
    <Stack spacing={4}>
      {isError && (
        <ErrorState title="The list could not be refreshed" message={loadErrorMessage(error)} onRetry={retry} />
      )}
      <Typography ref={statusRef} role="status" tabIndex={-1} variant="body2" color="text.secondary">
        {counted(result.total, 'resource', 'resources')} saved
      </Typography>
      <ResourceList result={result} titleAs="h3" />
      <Pagination
        label="Pages of saved resources"
        page={result.page}
        pageCount={result.pageCount}
        pathOf={(target) => myLibraryPath('saved', target)}
        onNavigate={() => statusRef.current?.focus()}
      />
    </Stack>
  );
}
