import { ErrorState } from '@/shared/ui';

// Shown instead of a blank page when a page throws or its code cannot be loaded.
export function RouteError() {
  return (
    <ErrorState
      message="This page could not be shown. Try again, or come back later."
      onRetry={() => window.location.reload()}
    />
  );
}
