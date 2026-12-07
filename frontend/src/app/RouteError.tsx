import { isRouteErrorResponse, useRouteError } from 'react-router';
import { routes } from '@/shared/config/routes';
import { AppLink, ErrorState } from '@/shared/ui';

const NOT_FOUND = 404;

// Shown instead of a blank page when a page throws, its code cannot be loaded or no route matches.
export function RouteError() {
  const error = useRouteError();
  const homeLink = <AppLink to={routes.home}>Go to Home</AppLink>;

  if (isRouteErrorResponse(error) && error.status === NOT_FOUND) {
    return <ErrorState title="Page not found" message="This page does not exist in OME." action={homeLink} />;
  }

  // React Router does not log errors of lazy routes itself
  console.error(error);
  return (
    <ErrorState
      message="This page could not be shown. Try again, or come back later."
      onRetry={() => window.location.reload()}
      action={homeLink}
    />
  );
}
