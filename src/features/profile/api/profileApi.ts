import { baseApi } from '@shared/lib';
import type { EmailOtpChallenge } from '@shared/ui';
import type { ApiEnvelope, ChangeMyPasswordPayload, MyAccount, UpdateMyAccountPayload } from '../types';

const ME = { type: 'Users' as const, id: 'ME' };

export const profileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyAccount: builder.query<ApiEnvelope<MyAccount>, void>({
      query: () => '/auth/me',
      providesTags: [ME],
    }),
    updateMyAccount: builder.mutation<ApiEnvelope<MyAccount>, UpdateMyAccountPayload>({
      query: (body) => ({ url: '/auth/me', method: 'PATCH', body }),
      // Write the server-confirmed account straight into the cache instead of refetching.
      async onQueryStarted(_payload, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(profileApi.util.upsertQueryData('getMyAccount', undefined, data));
        } catch { /* Errors are reported by the caller and the global error middleware. */ }
      },
    }),
    requestMyEmailOtp: builder.mutation<ApiEnvelope<EmailOtpChallenge>, { newEmail: string }>({
      query: (body) => ({ url: '/auth/me/email/otp', method: 'POST', body }),
    }),
    confirmMyEmail: builder.mutation<ApiEnvelope<MyAccount>, { challengeToken: string; otp: string }>({
      query: (body) => ({ url: '/auth/me/email', method: 'POST', body }),
      async onQueryStarted(_payload, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(profileApi.util.upsertQueryData('getMyAccount', undefined, data));
        } catch { /* Shown inside the email change dialog. */ }
      },
    }),
    changeMyPassword: builder.mutation<ApiEnvelope<undefined>, ChangeMyPasswordPayload>({
      query: (body) => ({ url: '/auth/me/password', method: 'POST', body }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMyAccountQuery, useUpdateMyAccountMutation, useChangeMyPasswordMutation, useRequestMyEmailOtpMutation, useConfirmMyEmailMutation,
} = profileApi;
