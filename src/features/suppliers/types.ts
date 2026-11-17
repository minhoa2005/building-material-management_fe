export type SupplierStatus = 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';

/**
 * Legacy-compatible supplier type retained for existing mockStore and
 * unported return/order helper consumers. Live supplier API endpoints use
 * `SupplierListItem` / `SupplierDetailItem` from `./api/suppliersApi`.
 */
export interface SupplierPartner {
  id: string;
  code: string;
  name: string;
  categories?: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  contactName?: string | null;
  contactPerson?: string | null;
  taxCode?: string | null;
  notes?: string | null;
  status: SupplierStatus | 'active' | 'suspended';
  statusReason?: string | null;
  defectRate90d: number;
  openPoCount?: number;
  paymentTerms?: string;
  leadTimeDays?: number;
  createdAt?: string;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

export interface SupplierNameItem {
  _id: string;
  id?: string;
  code?: string;
  name: string;
  status?: SupplierStatus;
}

export interface CreateSupplierDto {
  code: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  contactName?: string | null;
  taxCode?: string | null;
  notes?: string | null;
}

export interface UpdateSupplierDto {
  expectedUpdatedAt: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  contactName?: string | null;
  taxCode?: string | null;
  notes?: string | null;
}

export interface ChangeSupplierStatusDto {
  expectedUpdatedAt: string;
  status: SupplierStatus;
  reason: string;
}
