import type { ReactNode } from 'react';
import { AppLink, EmptyState } from '@/shared/ui';

export interface NoResourcesProps {
  page: number;
  pageCount: number;
  pathOf: (page: number) => string;
  title?: string;
  // What to try instead, when the search itself found nothing
  hint?: string;
  // A way out, such as a link to other resources
  action?: ReactNode;
}

// A link or bookmark can point past the last page, after cards are gone
export function NoResources({ page, pageCount, pathOf, title = 'No resources found', hint, action }: NoResourcesProps) {
  if (page > pageCount) {
    return (
      <EmptyState
        title="This page is past the last page of results"
        action={<AppLink to={pathOf(pageCount)}>Go to page {pageCount}</AppLink>}
      />
    );
  }
  return <EmptyState title={title} message={hint} action={action} />;
}
