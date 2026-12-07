import type { ResourceDetail } from '@/entities/resource';
import { shortDate } from '@/shared/lib';

// "Published 21 Nov 2026 · updated 23 Nov 2026", without the update when it is the same day
export function publishedLine({ published, updated }: Pick<ResourceDetail, 'published' | 'updated'>): string {
  const parts: string[] = [];
  if (published) parts.push(`Published ${shortDate(published)}`);
  if (updated && (!published || shortDate(updated) !== shortDate(published))) {
    parts.push(published ? `updated ${shortDate(updated)}` : `Updated ${shortDate(updated)}`);
  }
  return parts.join(' · ');
}

export function updatesText({ history, published }: Pick<ResourceDetail, 'history' | 'published'>): string | null {
  if (history.length > 0) return null;
  return published ? `No changes since it was published on ${shortDate(published)}.` : 'No changes yet.';
}

export interface TextDetail {
  term: string;
  values: string[];
}

// The facts that are lists of words, without the empty ones: a card often leaves some out
export function textDetails(resource: ResourceDetail): TextDetail[] {
  const details: TextDetail[] = [
    { term: resource.authors.length === 1 ? 'Author' : 'Authors', values: resource.authors },
    { term: 'Subject', values: resource.subjects },
    { term: 'Education level', values: resource.levels },
    { term: 'Language', values: resource.languages },
    { term: 'Type', values: resource.materialTypes },
  ];
  return details.filter(({ values }) => values.length > 0);
}
