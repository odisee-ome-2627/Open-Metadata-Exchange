import Stack from '@mui/material/Stack';
import { routes } from '@/shared/config/routes';
import { AppLink, EmptyState } from '@/shared/ui';

export function NotFoundPage() {
  return (
    <EmptyState
      titleAs="h1"
      title="Page not found"
      message="The link may be wrong, or the page may have moved."
      action={
        <Stack direction="row" sx={{ flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
          <AppLink to={routes.home}>Go to Home</AppLink>
          <AppLink to={routes.explore}>Explore channels</AppLink>
        </Stack>
      }
    />
  );
}
