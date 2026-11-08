import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { env } from "@app/env";

import { getAccessToken, setAccessToken } from "./authToken";
import { clearSession, saveSessionProfile, type SessionProfile } from "./authSession";
import { getCsrfTokenFromCookie } from "./csrf";
import { Mutex } from "async-mutex";
import { BaseQueryFn, FetchArgs } from "@reduxjs/toolkit/query";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";

const EXCLUDED_URLS = ["/auth/login", "/auth/refresh"];

const mutex = new Mutex();

const rawBaseQuery = fetchBaseQuery({
  baseUrl: env.apiUrl,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  await mutex.waitForUnlock();
  let result = await rawBaseQuery(args, api, extraOptions);
  if (!EXCLUDED_URLS.includes(typeof args === "string" ? args : args.url)) {
    if (result.error && result.error.status === 401) {
      if (!mutex.isLocked()) {
        const release = await mutex.acquire();
        try {
          const refreshResult = await rawBaseQuery(
            {
              url: "/auth/refresh",
              method: "POST",
            },
            api,
            extraOptions,
          );
          if (refreshResult.data) {
            const newAccessToken = (
              refreshResult.data as { data: { accessToken: string } }
            ).data.accessToken;
            const loggedUser = (refreshResult.data as { data: { user: SessionProfile } }).data.user;
            saveSessionProfile(loggedUser);
            setAccessToken(newAccessToken);
            result = await rawBaseQuery(args, api, extraOptions);
          } else {
            if (refreshResult.error?.status === 401) clearSession();
            result = { error: refreshResult.error! };
          }
        } catch (error) {
          clearSession();
          result = { error: { status: 401, data: error instanceof Error ? error.message : "Invalid session" } };
        } finally {
          release();
        }
      } else {
        await mutex.waitForUnlock();
        result = await rawBaseQuery(args, api, extraOptions);
      }
    }
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Orders",
    "Users",
    "Roles",
    "Replenishments",
    "Products",
    "Lots",
    "Suppliers",
    "PurchaseOrders",
    "ReturnWorkflows",
    "Transfers",
  ],
  endpoints: () => ({}),
});

/**
 * The Claim service returns `ApiGetResponse<T>`, which puts the payload under
 * `result`. Older deployments answer with the bare payload, so accept both —
 * a2's dashboardService.ts does the same check before reading the data.
 */
export function unwrapResult<T>(payload: T | { result: T }): T {
  if (
    payload &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    "result" in payload
  ) {
    const inner = (payload as { result: T }).result;
    if (inner !== null && inner !== undefined) return inner;
  }
  return payload as T;
}
