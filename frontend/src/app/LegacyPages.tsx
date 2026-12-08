import { lazy, Suspense } from 'react';
import { LoadingState } from '@/shared/ui';

const LegacyApp = lazy(() => import('@legacy'));

export function LegacyPages() {
  return (
    <Suspense fallback={<LoadingState />}>
      <LegacyApp />
    </Suspense>
  );
}
