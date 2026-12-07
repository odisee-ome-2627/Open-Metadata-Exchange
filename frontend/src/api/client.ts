import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios';

const TIMEOUT_MS = 15_000;
const FIRST_ERROR_STATUS = 400;

// http: the server answered with an error status. bad-response: it answered, but not with JSON,
// such as the HTML page of a CMS. unknown: anything else, such as a bug in the request code.
export type ApiErrorKind = 'http' | 'bad-response' | 'network' | 'timeout' | 'cancelled' | 'unknown';

// Every failed API call rejects with this error, so a page can tell why without knowing axios.
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly body: unknown;

  constructor(kind: ApiErrorKind, message: string, options: { status?: number; body?: unknown; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.kind = kind;
    this.status = options.status ?? null;
    this.body = options.body ?? null;
  }
}

function describeRequest(error: AxiosError): string {
  const method = error.config?.method?.toUpperCase() ?? 'GET';
  return `${method} ${error.config?.url ?? ''}`.trim();
}

function fromAxiosError(error: AxiosError): ApiError {
  const request = describeRequest(error);
  if (error.response) {
    const { status, data } = error.response;
    // A 2xx only gets here when its JSON could not be parsed
    if (status < FIRST_ERROR_STATUS) {
      return new ApiError('bad-response', `${request}: the answer is not JSON`, { status, body: data, cause: error });
    }
    return new ApiError('http', `${request}: the server answered ${status}`, { status, body: data, cause: error });
  }
  if (error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT) {
    return new ApiError('timeout', `${request}: the server did not answer in time`, { cause: error });
  }
  if (error.code === AxiosError.ERR_NETWORK) {
    return new ApiError('network', `${request}: the server could not be reached`, { cause: error });
  }
  return new ApiError('unknown', `${request}: ${error.message}`, { cause: error });
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isCancel(error)) return new ApiError('cancelled', 'The request was cancelled', { cause: error });
  if (axios.isAxiosError(error)) return fromAxiosError(error);
  const message = error instanceof Error ? error.message : 'The request failed';
  return new ApiError('unknown', message, { cause: error });
}

function isJson(response: AxiosResponse): boolean {
  const type = response.headers['content-type'];
  return typeof type === 'string' && type.includes('json');
}

function rejectNonJson(response: AxiosResponse): AxiosResponse {
  if (response.status === 204 || isJson(response)) return response;
  const request = `${response.config.method?.toUpperCase() ?? 'GET'} ${response.config.url ?? ''}`;
  throw new ApiError('bad-response', `${request}: the answer is not JSON`, {
    status: response.status,
    body: response.data,
  });
}

// The one HTTP client of the new app. Only the query hooks use it, never a component.
// The tenant comes from the hostname of the node (#298), so no tenant header is sent.
export function createApiClient(baseURL: string): AxiosInstance {
  const client = axios.create({
    baseURL,
    timeout: TIMEOUT_MS,
    responseType: 'json',
    // Without this axios hands over the raw text when an answer is not valid JSON
    transitional: { silentJSONParsing: false },
  });
  client.interceptors.response.use(rejectNonJson, (error: unknown) => Promise.reject(toApiError(error)));
  return client;
}
