import { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { ApiError, toApiError } from './client';
import { shouldRetry } from './queryClient';

function httpError(status: number, data: unknown = null): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
    status,
    statusText: '',
    data,
    headers: {},
    config,
  });
}

describe('toApiError', () => {
  test('an answer with an error status becomes an http error with its status and body', () => {
    const error = toApiError(httpError(422, { detail: 'tenant' }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'http', status: 422, body: { detail: 'tenant' } });
  });

  test('a timeout', () => {
    expect(toApiError(new AxiosError('timeout', 'ECONNABORTED')).kind).toBe('timeout');
  });

  test('no answer at all is a network error', () => {
    expect(toApiError(new AxiosError('Network Error', 'ERR_NETWORK')).kind).toBe('network');
  });

  test('a cancelled request', () => {
    expect(toApiError(new CanceledError()).kind).toBe('cancelled');
  });

  test('keeps an ApiError as it is', () => {
    const error = new ApiError('http', 'x', 404);
    expect(toApiError(error)).toBe(error);
  });
});

describe('shouldRetry', () => {
  test.each([
    ['a timeout', new ApiError('timeout', 'x'), true],
    ['a network error', new ApiError('network', 'x'), true],
    ['a server error', new ApiError('http', 'x', 503), true],
    ['a client error', new ApiError('http', 'x', 404), false],
    ['a cancelled request', new ApiError('cancelled', 'x'), false],
    ['an unknown error', new Error('x'), false],
  ])('%s: retry %s', (_name, error, retry) => {
    expect(shouldRetry(0, error)).toBe(retry);
  });

  test('stops after two retries', () => {
    expect(shouldRetry(2, new ApiError('timeout', 'x'))).toBe(false);
  });
});
