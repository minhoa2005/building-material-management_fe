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
  customPermissionOverrides?: Record<string, boolean>; // key format: `${moduleId}.${action}`
  notes?: string;
  activityLogs?: ActivityLogItem[];
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve';

export interface ModulePermissionSpec {
  moduleId: string;
  moduleName: string;
  supportedActions: PermissionAction[];
}

export interface RolePermissionMatrix {
  role: StaffRole;
  roleName: string;
  roleTitle: string;
  description: string;
  isSystem: boolean;
  actions: Record<string, Partial<Record<PermissionAction, boolean>>>;
}

export interface PermissionItem {
  key: string;
  label: string;
  enabled: boolean;
  description?: string;
}

export interface PermissionCategory {
  category: string;
  items: PermissionItem[];
}


export interface RolePermissionConfig {
  role: StaffRole;
  roleName: string;
  roleTitle: string;
  description: string;
  badgeColor: string;
  permissions: PermissionCategory[];
}
