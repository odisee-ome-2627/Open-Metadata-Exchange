import axios, { type AxiosInstance } from 'axios';

const TIMEOUT_MS = 15_000;

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'cancelled';

// Every failed API call rejects with this error, so a page can tell why without knowing axios.
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly body: unknown;

  constructor(kind: ApiErrorKind, message: string, status: number | null = null, body: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.body = body;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error)) return new ApiError('cancelled', 'The request was cancelled');
  if (!axios.isAxiosError(error)) {
    return new ApiError('network', error instanceof Error ? error.message : 'The request failed');
  }
  if (error.response) {
    const { status, data } = error.response;
    return new ApiError('http', `The server answered ${status}`, status, data);
  }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ApiError('timeout', 'The server did not answer in time');
  }
  return new ApiError('network', 'The server could not be reached');
}

// The one HTTP client of the app. Only the query hooks use it, never a component.
// The tenant comes from the hostname of the node (#298), so no tenant header is sent.
export function createApiClient(baseURL: string): AxiosInstance {
  const client = axios.create({ baseURL, timeout: TIMEOUT_MS });
  client.interceptors.response.use(undefined, (error: unknown) => Promise.reject(toApiError(error)));
  return client;
}
