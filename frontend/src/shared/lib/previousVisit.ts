import { useState } from 'react';

export type PreviousVisit = { kind: 'first' } | { kind: 'at'; at: Date } | { kind: 'unknown' };

export interface VisitStores {
  local: Pick<Storage, 'getItem' | 'setItem'>;
  session: Pick<Storage, 'getItem' | 'setItem'>;
}

const LAST_VISIT_KEY = 'ome:last-visit';
const SESSION_VISIT_KEY = 'ome:previous-visit';
const FIRST_VISIT = 'first';

function visitOf(stored: string): PreviousVisit {
  if (stored === FIRST_VISIT) return { kind: 'first' };
  const at = new Date(stored);
  return Number.isNaN(at.getTime()) ? { kind: 'first' } : { kind: 'at', at };
}

// The previous visit stays fixed for the whole browser session, so a reload keeps what was new.
// The next session compares with the start of this one.
export function previousVisit({ local, session }: VisitStores, now: Date): PreviousVisit {
  const kept = session.getItem(SESSION_VISIT_KEY);
  if (kept !== null) return visitOf(kept);
  const last = local.getItem(LAST_VISIT_KEY) ?? FIRST_VISIT;
  session.setItem(SESSION_VISIT_KEY, last);
  local.setItem(LAST_VISIT_KEY, now.toISOString());
  return visitOf(last);
}

function readPreviousVisit(): PreviousVisit {
  try {
    return previousVisit({ local: localStorage, session: sessionStorage }, new Date());
  } catch {
    return { kind: 'unknown' };
  }
}

export function usePreviousVisit(): PreviousVisit {
  const [visit] = useState(readPreviousVisit);
  return visit;
}
