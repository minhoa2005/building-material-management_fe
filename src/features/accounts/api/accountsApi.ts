import type { EmailOtpChallenge } from '@shared/ui';
import { baseApi } from '@shared/lib';
import type { StaffAccount, StaffRole } from '../types';

export interface UsersListResponse {
  items: StaffAccount[];
  total: number;
  page: number;
  limit: number;
}

export interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
}

export interface CreateUserPayload {
  username: string;
  fullName: string;
  roleCode: string;
  phone?: string;
  email: string; warehouseIds?: string[];
  isActive?: boolean;
}

export interface UpdateUserPayload {
  fullName?: string;
  roleCode?: string;
  phone?: string;
  /** Email is no longer accepted by PUT /users/:id; use the OTP mutations below. */
  warehouseIds?: string[];
  isActive?: boolean;
}

export interface RolePermissionItem {
  id: string;
  code: string;
  roleKey: StaffRole;
  userCount: number;
  name:string; description?:string; isSystemRole:boolean; isActive:boolean;
  permissions: string[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const accountsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    userOptions:builder.query<ApiResponse<{roles:Array<{id:string;code:string;name:string}>;warehouses:Array<{id:string;code:string;name:string}>}>,void>({query:()=>'/users/options',providesTags:['Roles']}),
    permissions:builder.query<ApiResponse<Array<{id:string;code:string;name:string;description?:string}>>,void>({query:()=>'/roles/permissions'}),
    createRole:builder.mutation<ApiResponse<{id:string;code:string}>,{code:string;name:string;description?:string;permissionCodes:string[]}>({query:body=>({url:'/roles',method:'POST',body}),invalidatesTags:['Roles']}),
    getUsers: builder.query<ApiResponse<UsersListResponse>, ListUsersParams | void>({
      query: (params) => ({
        url: '/users',
        params: params || {},
      }),
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({ type: 'Users' as const, id })),
              { type: 'Users' as const, id: 'LIST' },
            ]
          : [{ type: 'Users' as const, id: 'LIST' }],
    }),

    getUserById: builder.query<ApiResponse<StaffAccount>, string>({
      query: (id) => `/users/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Users', id }],
    }),

    createUser: builder.mutation<ApiResponse<StaffAccount>, CreateUserPayload>({
      query: (body) => ({
        url: '/users',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Users', id: 'LIST' }, { type: 'Roles' as const, id: 'LIST' }],
    }),

    updateUser: builder.mutation<ApiResponse<StaffAccount>, { id: string; data: UpdateUserPayload }>({
      query: ({ id, data }) => ({
        url: `/users/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Users', id },
        { type: 'Users', id: 'LIST' },
        { type: 'Roles' as const, id: 'LIST' },
      ],
    }),

    requestUserEmailOtp: builder.mutation<ApiResponse<EmailOtpChallenge>, { id: string; newEmail: string }>({
      query: ({ id, newEmail }) => ({ url: `/users/${id}/email/otp`, method: 'POST', body: { newEmail } }),
    }),

    confirmUserEmail: builder.mutation<ApiResponse<StaffAccount>, { id: string; challengeToken: string; otp: string }>({
      query: ({ id, challengeToken, otp }) => ({ url: `/users/${id}/email`, method: 'POST', body: { challengeToken, otp } }),
      invalidatesTags: (_res, _err, { id }) => [{ type: 'Users', id }, { type: 'Users', id: 'LIST' }],
    }),

    toggleUserStatus: builder.mutation<ApiResponse<StaffAccount>, { id: string; isActive: boolean; reason?: string }>({
      query: ({ id, isActive, reason }) => ({
        url: `/users/${id}/status`,
        method: 'PATCH',
        body: { isActive, ...(reason && { reason }) },
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Users', id },
        { type: 'Users', id: 'LIST' },
      ],
    }),

    getRoles: builder.query<ApiResponse<RolePermissionItem[]>, void>({
      query: () => '/roles',
      providesTags: [{ type: 'Roles' as const, id: 'LIST' }],
    }),

    updateRolePermissions: builder.mutation<
      ApiResponse<RolePermissionItem>,
      { roleCode: string; permissionCodes: string[] }
    >({
      query: ({ roleCode, permissionCodes }) => ({
        url: `/roles/${roleCode}/permissions`,
        method: 'PUT',
        body: { permissionCodes },
      }),
      invalidatesTags: [{ type: 'Roles' as const, id: 'LIST' }, 'Users'],
    }),
  }),
  overrideExisting: false,
});

export const { useUserOptionsQuery,usePermissionsQuery,useCreateRoleMutation,
  useGetUsersQuery,
  useGetUserByIdQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useToggleUserStatusMutation,
  useRequestUserEmailOtpMutation,
  useConfirmUserEmailMutation,
  useGetRolesQuery,
  useUpdateRolePermissionsMutation,
} = accountsApi;
