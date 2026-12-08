export type StaffRole = string;
export type AccountStatus = 'active' | 'inactive';

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  action: string;
  performedBy: string;
  ipAddress: string;
  device: string;
  details?: string;
}

export interface StaffAccount {
  id: string; // e.g. NV001, ACC-001
  username: string;
  fullName: string;
  email: string;
  phone: string;
  dob?: string;
  address?: string;
  role: StaffRole; // primary role
  roles: StaffRole[]; // assigned roles list
  facility: string;
  warehouseIds?: string[];
  assignedWarehouses?: string[]; // required if role includes warehouse
  department?: string;
  status: AccountStatus;
  lockReason?: string;
  mustChangePasswordOnFirstLogin?: boolean;
  avatar?: string;
  createdAt: string;
  /** Last successful sign-in; null when the account has never signed in since 23/11/2026. */
  lastLogin: string | null;
  permissions?: string[];
  notes?: string;
  activityLogs?: ActivityLogItem[];
}
