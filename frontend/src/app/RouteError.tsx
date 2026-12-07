import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { routes } from '@/shared/config/routes';
import { AppLink, ErrorState } from '@/shared/ui';
import { documentTitle } from './layout/navigation';

// Shown instead of a blank page when a page throws or its code cannot be loaded.
// An unknown path never gets here: the old pages answer it with their own "Page not found".
export function RouteError() {
  const error = useRouteError();
  useEffect(() => {
    document.title = documentTitle('Error');
  }, []);
  useEffect(() => {
    // React Router logs render errors itself, but not a failed route lazy() or loader
    console.error(error);
  }, [error]);
  return (
    <ErrorState
      message="This page could not be shown. Try again, or come back later."
      onRetry={() => window.location.reload()}
      action={<AppLink to={routes.home}>Go to Home</AppLink>}
    />
  );
}
