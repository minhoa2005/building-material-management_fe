import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { env } from "@app/env";

import { getAccessToken, setAccessToken } from "./authToken";
import {
  clearSession,
  getSessionGeneration,
  saveSessionProfile,
  type SessionProfile,
} from "./authSession";
import { getCsrfTokenFromCookie } from "./csrf";
import { Mutex } from "async-mutex";
import { BaseQueryFn, FetchArgs } from "@reduxjs/toolkit/query";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";

const EXCLUDED_URLS = ["/auth/login", "/auth/refresh", "/auth/logout"];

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
    headers.set("bypass-tunnel-reminder", "true");
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  // Logout must not wait for a slow refresh, or trigger refresh itself.
  if (EXCLUDED_URLS.includes(typeof args === "string" ? args : args.url)) {
    return rawBaseQuery(args, api, extraOptions);
  }
  const generation = getSessionGeneration();
  const hadSession = Boolean(getAccessToken());
  const isCurrentSession = () => generation === getSessionGeneration();
  const sessionEnded = {
    error: {
      status: 401 as const,
      data: { message: "Phiên đăng nhập đã kết thúc." },
    },
  };

  await mutex.waitForUnlock();
  if (!isCurrentSession()) return sessionEnded;
  let result = await rawBaseQuery(args, api, extraOptions);
  if (!isCurrentSession()) return sessionEnded;
  if (hadSession && getAccessToken()) {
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
          if (!isCurrentSession()) return sessionEnded;
          if (refreshResult.data) {
            const newAccessToken = (
              refreshResult.data as { data: { accessToken: string } }
            ).data.accessToken;
            if (typeof newAccessToken !== "string" || !newAccessToken) {
              throw new Error("Thông tin phiên đăng nhập không hợp lệ.");
            }
            const loggedUser = (
              refreshResult.data as { data: { user: SessionProfile } }
            ).data.user;
            saveSessionProfile(loggedUser);
            setAccessToken(newAccessToken);
            result = await rawBaseQuery(args, api, extraOptions);
          } else {
            if (refreshResult.error?.status === 401) clearSession();
            result = { error: refreshResult.error! };
          }
        } catch (error) {
          if (isCurrentSession()) clearSession();
          result = {
            error: {
              status: 401,
              data: error instanceof Error ? error.message : "Invalid session",
            },
          };
        } finally {
          release();
        }
      } else {
        await mutex.waitForUnlock();
        if (!isCurrentSession()) return sessionEnded;
        result = await rawBaseQuery(args, api, extraOptions);
      }
    }
  }
  return isCurrentSession() ? result : sessionEnded;
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "NativeStock",
    "WarehouseLocations",
    "Orders",
    "Transfers",
    "Users",
    "Roles",
    "Replenishments",
    "Products",
    "Suppliers",
    "PurchaseOrders",
    "Lots",
    "ReturnWorkflows",
    "Uom",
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
