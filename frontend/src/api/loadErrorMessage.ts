import { ApiError, isServerError } from './client';

// Shown after the query client gave up retrying. A 4xx, or an error that is not an ApiError such as a
// missing Microsites section, means the answer does not fit this app, so a retry will not help.
export function loadErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'The node sent an answer OME cannot read. Try again later.';
  if (error.kind === 'network' || error.kind === 'timeout') return 'Check your connection and try again.';
  if (isServerError(error)) return 'The node had a problem. Try again in a moment.';
  return 'The node sent an answer OME cannot read. Try again later.';
}
