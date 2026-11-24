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
    warehouseIds?: string[];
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
  warehouseIds?: string[];
}

export interface ForgotPasswordOtpChallenge {
  challengeToken: string;
  maskedEmail: string;
  expiresAt: string;
  resendAfterSeconds: number;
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
    forgotPassword: builder.mutation<{ success: boolean; message: string }, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    // Forgot password, OTP option: code to the account email, then the user chooses the new password.
    forgotPasswordOtp: builder.mutation<ApiResponse<ForgotPasswordOtpChallenge>, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password/otp', method: 'POST', body }),
    }),
    resetPasswordWithOtp: builder.mutation<{ success: boolean; message: string }, { challengeToken: string; otp: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/forgot-password/reset', method: 'POST', body }),
    }),
    logout: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
        timeout: 5000,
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
  useForgotPasswordMutation,
  useForgotPasswordOtpMutation,
  useResetPasswordWithOtpMutation,
  useLogoutMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
} = authApi;

export const useAuthMeQuery = useGetMeQuery;
export const useLazyAuthMeQuery = useLazyGetMeQuery;
