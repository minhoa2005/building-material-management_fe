import type { SupplierCooperationStatus } from './api/suppliersApi';

export const SUPPLIER_FIELD_LIMITS = {
  codeMax: 40,
  nameMax: 200,
  contactNameMax: 160,
  taxCodeMax: 50,
  phoneMax: 30,
  emailMax: 254,
  addressMax: 500,
  notesMax: 2000,
  statusReasonMax: 2000,
} as const;

export const SUPPLIER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SupplierStatusMeta {
  value: SupplierCooperationStatus;
  label: string;
  tagColor: 'green' | 'orange' | 'red';
  description: string;
  actionLabel: string;
  isLocking: boolean;
}

export const SUPPLIER_STATUS_META: Record<SupplierCooperationStatus, SupplierStatusMeta> = {
  ACTIVE: {
    value: 'ACTIVE',
    label: 'Đang hợp tác',
    tagColor: 'green',
    description: 'Hoạt động bình thường, có thể chọn khi lập đơn mua hàng mới.',
    actionLabel: 'Kích hoạt hợp tác',
    isLocking: false,
  },
  SUSPENDED: {
    value: 'SUSPENDED',
    label: 'Tạm dừng',
    tagColor: 'orange',
    description: 'Tạm ngưng tạo đơn mua hàng mới với nhà cung cấp này.',
    actionLabel: 'Xác nhận tạm dừng',
    isLocking: true,
  },
  TERMINATED: {
    value: 'TERMINATED',
    label: 'Ngừng hợp tác',
    tagColor: 'red',
    description: 'Ngừng hợp tác và không cho phép lập đơn mua hàng mới.',
    actionLabel: 'Xác nhận ngừng hợp tác',
    isLocking: true,
  },
};

export const SUPPLIER_DOCUMENT_STATUS_META: Record<
  string,
  { label: string; color: 'default' | 'blue' | 'orange' | 'green' | 'red' | 'purple' }
> = {
  DRAFT: { label: 'Bản nháp', color: 'default' },
  OPEN: { label: 'Đang mở', color: 'blue' },
  SUBMITTED: { label: 'Đã gửi duyệt', color: 'blue' },
  APPROVED: { label: 'Đã duyệt', color: 'green' },
  PARTIAL: { label: 'Nhận một phần', color: 'orange' },
  PARTIALLY_RECEIVED: { label: 'Nhận một phần', color: 'orange' },
  RECEIVED: { label: 'Đã nhận đủ', color: 'green' },
  COMPLETED: { label: 'Hoàn tất', color: 'green' },
  CLOSED: { label: 'Đã đóng', color: 'green' },
  POSTED: { label: 'Đã nhập kho', color: 'green' },
  PENDING_REVIEW: { label: 'Chờ duyệt', color: 'orange' },
  PENDING_AGREEMENT: { label: 'Chờ thỏa thuận', color: 'orange' },
  AGREED: { label: 'Đã thỏa thuận', color: 'blue' },
  DISPATCHED: { label: 'Đã xuất trả', color: 'purple' },
  RETURNED: { label: 'Đã trả hàng', color: 'purple' },
  REVERSED: { label: 'Đã hoàn tác', color: 'red' },
  REJECTED: { label: 'Từ chối', color: 'red' },
  CANCELLED: { label: 'Đã hủy', color: 'red' },
};

export const SUPPLIER_HISTORY_ACTION_META: Record<
  string,
  { label: string; color: 'blue' | 'green' | 'orange' | 'red' | 'default' }
> = {
  CREATE_SUPPLIER: { label: 'Tạo nhà cung cấp', color: 'green' },
  UPDATE_SUPPLIER: { label: 'Cập nhật thông tin', color: 'blue' },
  CHANGE_SUPPLIER_STATUS: { label: 'Đổi trạng thái', color: 'orange' },
  CHANGE_COOPERATION_STATUS: { label: 'Đổi trạng thái', color: 'orange' },
  UPDATE_COOPERATION_STATUS: { label: 'Đổi trạng thái', color: 'orange' },
};

export const SUPPLIER_FIELD_LABELS: Record<string, string> = {
  name: 'Tên nhà cung cấp',
  contactName: 'Người liên hệ',
  phone: 'Số điện thoại',
  email: 'Email',
  address: 'Địa chỉ',
  taxCode: 'Mã số thuế',
  notes: 'Ghi chú',
  status: 'Trạng thái',
  statusReason: 'Lý do trạng thái',
};
