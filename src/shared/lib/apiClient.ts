import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import { env } from '@app/env';

import { getAccessToken } from './authToken';
import { getCsrfTokenFromCookie } from './csrf';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: env.apiUrl,
    credentials: 'include',
    prepareHeaders: (headers) => {
      const token = getAccessToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const csrfToken = getCsrfTokenFromCookie();
      if (csrfToken) {
        headers.set('X-CSRF-Token', csrfToken);
      }
      return headers;
    },
  }),
  tagTypes: ['Orders', 'Users', 'Roles'],
  endpoints: () => ({}),
});

/**
 * The Claim service returns `ApiGetResponse<T>`, which puts the payload under
 * `result`. Older deployments answer with the bare payload, so accept both —
 * a2's dashboardService.ts does the same check before reading the data.
 */
export function unwrapResult<T>(payload: T | { result: T }): T {
  if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'result' in payload) {
    const inner = (payload as { result: T }).result;
    if (inner !== null && inner !== undefined) return inner;
  }
  return payload as T;
}
