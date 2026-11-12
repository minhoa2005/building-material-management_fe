export function getCommandErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (
      data &&
      typeof data === 'object' &&
      'message' in data &&
      typeof (data as { message?: unknown }).message === 'string'
    ) {
      return (data as { message: string }).message;
    }
  }
  return 'Chưa thực hiện được thao tác. Dữ liệu được giữ lại; tải lại nguồn nếu đã thay đổi.';
}

export function getReceiptStatusTag(status: string): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
} {
  switch (status) {
    case 'DRAFT':
      return { label: 'Bản nháp', color: 'warning' };
    case 'PENDING_APPROVAL':
      return { label: 'Chờ duyệt', color: 'warning' };
    case 'APPROVED':
      return { label: 'Đã duyệt', color: 'success' };
    case 'POSTED':
      return { label: 'Đã nhập kho', color: 'success' };
    case 'REVERSED':
      return { label: 'Đã đảo nhập', color: 'error' };
    case 'CANCELLED':
      return { label: 'Đã hủy', color: 'error' };
    default:
      return { label: '—', color: 'default' };
  }
}

export function getQualityTag(qualityCode?: string): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
} {
  switch (qualityCode) {
    case 'GOOD':
      return { label: 'Đạt chuẩn', color: 'success' };
    case 'DAMAGED':
      return { label: 'Hư hỏng', color: 'error' };
    case 'PENDING':
      return { label: 'Chờ kiểm tra', color: 'warning' };
    case 'BLOCKED':
      return { label: 'Phong tỏa', color: 'error' };
    default:
      return { label: qualityCode || '—', color: 'default' };
  }
}
