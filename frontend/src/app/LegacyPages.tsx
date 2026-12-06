import { lazy, Suspense } from 'react';
import { LoadingState } from '@/shared/ui';

const LegacyApp = lazy(() => import('@legacy'));

// The pages of today. A page leaves this when it is rebuilt and gets its own route.
export function LegacyPages() {
  return (
    <Suspense fallback={<LoadingState />}>
      <LegacyApp />
    </Suspense>
  );
}
