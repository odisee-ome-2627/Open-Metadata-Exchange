import { ApiError, isServerError } from './client';

const UNREADABLE = 'The node sent an answer OME cannot read. Try again later.';

// Shown after the query client gave up retrying. A 4xx, or an error that is not an ApiError such as a
// missing Microsites section, means the answer does not fit this app, so a retry will not help.
export function loadErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return UNREADABLE;
  switch (error.kind) {
    case 'network':
    case 'timeout':
    case 'cancelled':
      return 'Check your connection and try again.';
    case 'http':
      return isServerError(error) ? 'The node had a problem. Try again in a moment.' : UNREADABLE;
    case 'bad-response':
      return UNREADABLE;
    case 'unknown':
      return 'Something went wrong in OME. Try again later.';
    default: {
      const unhandled: never = error.kind;
      return unhandled;
    }
  }
}
