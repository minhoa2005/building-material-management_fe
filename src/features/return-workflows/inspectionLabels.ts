import type { ReturnInspectionFlow, ReturnInspectionStatus } from './api';

export const inspectionPath = '/return-inspections';

export const inspectionStatuses = {
  WAITING: { label: 'Chờ kiểm', color: 'default' },
  DRAFT: { label: 'Bản nháp', color: 'warning' },
  CONFIRMED: { label: 'Đã chốt kiểm', color: 'success' },
  DISPATCHED: { label: 'Đã dùng để xuất', color: 'default' },
  CANCELLED: { label: 'Đã hủy', color: 'error' },
} satisfies Record<ReturnInspectionStatus, { label: string; color: string }>;

export const inspectionFlows = {
  CUSTOMER: 'Khách trả hàng',
  STORE: 'Trả NCC từ tồn cửa hàng',
  CUSTODY: 'Trả NCC từ hàng giữ hộ',
  MIXED: 'Trả NCC từ cả hai nguồn',
} satisfies Record<ReturnInspectionFlow, string>;
