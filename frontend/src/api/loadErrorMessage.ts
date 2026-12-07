import { ApiError, isServerError } from './client';

// What a page says when its data could not be loaded, after the retries of the query client
export function loadErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'The node sent an answer OME cannot read. Try again later.';
  if (error.kind === 'network' || error.kind === 'timeout') return 'Check your connection and try again.';
  if (isServerError(error)) return 'The node had a problem. Try again in a moment.';
  return 'The node sent an answer OME cannot read. Try again later.';
}
