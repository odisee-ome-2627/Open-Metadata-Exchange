import { isHttpError, type Schemas } from '@/api';

export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  // The CMS address of the item, when the node gave one
  | { kind: 'saved'; cmsUrl: string | null }
  | { kind: 'failed'; message: string; canRetry: boolean };

const ALREADY_SAVED = 409;

// Trying again gives the same answer for these
const FINAL_FAILURES: Record<number, string> = {
  401: 'This node does not let you save resources.',
  403: 'This node does not let you save resources.',
  404: 'This resource is no longer on the exchange.',
  422: 'Your library cannot read this resource.',
  501: 'This node cannot save resources to a library.',
};

const RETRY_MESSAGE = 'Saving failed. Try again.';

// These can pass on a retry, but the reader should know which side failed
const RETRYABLE_FAILURES: Record<number, string> = {
  502: 'Your library did not answer. Try again later.',
};

function isSavedItem(value: unknown): value is Schemas['SavedItem'] {
  return typeof value === 'object' && value !== null && typeof (value as { cms_url?: unknown }).cms_url === 'string';
}

export function savedState(answer: Schemas['SaveResponse']): SaveState {
  return { kind: 'saved', cmsUrl: answer.cms_url || null };
}

// A 409 is a resource the library has already: for the reader that is saved
export function stateAfterError(error: unknown): SaveState {
  if (!isHttpError(error)) return { kind: 'failed', message: RETRY_MESSAGE, canRetry: true };
  if (error.status === ALREADY_SAVED) {
    const detail = (error.body as { detail?: unknown } | null)?.detail;
    return { kind: 'saved', cmsUrl: isSavedItem(detail) ? detail.cms_url : null };
  }
  const finalMessage = FINAL_FAILURES[error.status];
  if (finalMessage) return { kind: 'failed', message: finalMessage, canRetry: false };
  return { kind: 'failed', message: RETRYABLE_FAILURES[error.status] ?? RETRY_MESSAGE, canRetry: true };
}
