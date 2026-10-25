import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { env } from "@app/env";

import { clearAccessToken, getAccessToken, setAccessToken } from "./authToken";
import { getCsrfTokenFromCookie } from "./csrf";
import { Mutex } from "async-mutex";
import { BaseQueryFn, FetchArgs } from "@reduxjs/toolkit/query";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";

type userData = {
  id: string;
  username: string;
  fullName: string;
  phone?: string;
  roles: string[];
  primaryRole: string;
  permissions?: string[];
};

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
            const loggedUser = (
              refreshResult.data as { data: { user: userData } }
            ).data.user;
            setAccessToken(newAccessToken);
            localStorage.setItem(
              "tile_erp_user",
              JSON.stringify({
                id: loggedUser.id,
                name: loggedUser.fullName,
                role: loggedUser.primaryRole,
                roles: loggedUser.roles,
                email: loggedUser.username,
                roleTitle: loggedUser.primaryRole,
                permissions: loggedUser.permissions || [],
                warehouseId:
                  loggedUser.primaryRole === "warehouse" ? "wh-01" : undefined,
              }),
            );
            result = await rawBaseQuery(args, api, extraOptions);
          } else {
            clearAccessToken();
            window.location.href = "/login";
          }
        } catch (error) {
          console.error("Error refreshing token:", error);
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
  tagTypes: ["Orders", "Users", "Roles"],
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
