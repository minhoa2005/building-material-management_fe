/** Account of the signed-in user, as returned by `GET /auth/me`. */
export interface MyAccountWarehouse {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface MyAccount {
  id: string;
  username: string;
  fullName: string;
  phone?: string;
  email?: string;
  role: string;
  roles?: string[];
  primaryRole?: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
  warehouseIds: string[];
  warehouses: MyAccountWarehouse[];
  version: number;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Self-service edit. Email changes use the OTP flow; role, warehouses and status stay admin-managed. */
export interface UpdateMyAccountPayload {
  fullName?: string;
  phone?: string;
  version: number;
}

export interface ChangeMyPasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiFailure {
  status?: number | string;
  data?: { message?: string; code?: string; fieldErrors?: { path: string; message: string }[] };
}
