import type { PreviousVisit } from '@/shared/lib';

export function isNewSince(published: string, subscribedSince: string, visit: PreviousVisit): boolean {
  if (visit.kind === 'unknown') return false;
  const at = Date.parse(published);
  if (at <= Date.parse(subscribedSince)) return false;
  return visit.kind === 'first' || at > visit.at.getTime();
}
