import { baseApi } from '@shared/lib';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponseData {
  accessToken: string;
  user: {
    id: string;
    username: string;
    fullName: string;
    phone?: string;
    role?: string;
    roles?: string[];
    primaryRole?: string;
    permissions?: string[];
  };
}

export interface CurrentUserProfile {
  id: string;
  username: string;
  fullName: string;
  phone?: string;
  role?: string;
  roles?: string[];
  primaryRole?: string;
  permissions: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<ApiResponse<LoginResponseData>, LoginRequest>({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    getMe: builder.query<ApiResponse<CurrentUserProfile>, void>({
      query: () => '/auth/me',
    }),
  }),
  overrideExisting: false,
});

export const {
  useLoginMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
} = authApi;

export const useAuthMeQuery = useGetMeQuery;
export const useLazyAuthMeQuery = useLazyGetMeQuery;
