export interface SupplierPartner {
  id: string;
  code: string;
  name: string;
  categories: string;
  phone: string;
  email: string;
  defectRate90d: number;
  status: 'active' | 'suspended';
  statusReason?: string;
  openPoCount?: number;
  paymentTerms?: string;
  taxCode?: string;
  address?: string;
  contactPerson?: string;
  leadTimeDays?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
