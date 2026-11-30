export const issueStatuses: Record<string, string> = { PENDING_APPROVAL: 'Chờ Owner duyệt', DRAFT: 'Nháp', PICKED: 'Đã soạn xong', POSTED: 'Đã xuất kho', CANCELLED: 'Đã hủy', OPEN: 'Chờ soạn', PARTIAL: 'Đang soạn', CONFIRMED: 'Đã xác nhận' };
export const issuePath = (id: string, kind?: string) => '/goods-issues/' + encodeURIComponent(id) + (kind === 'TRANSFER' ? '?kind=TRANSFER' : '');
export const isSupplierIssue = (kind: string) => kind === 'SUPPLIER_RETURN' || kind === 'SUPPLIER_CUSTODY_RELEASE';
export const issueReason = (kind?: string) => ({
  SALE: 'Xuất bán', OTHER: 'Xuất khác', SUPPLIER_RETURN: 'Trả hàng NCC', SUPPLIER_CUSTODY_RELEASE: 'Trả hàng giữ hộ NCC', TRANSFER: 'Xuất điều chuyển',
} as Record<string, string>)[kind ?? ''] ?? '—';
export const errorText = (cause: unknown) => (cause as { data?: { message?: string } })?.data?.message || (cause as Error)?.message || 'Không thực hiện được. Kiểm tra kết nối và thử lại.';
export const dateLabel = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export function issueDateFilters(from: string, to: string) {
  return { ...(from && { from: new Date(from + 'T00:00:00+07:00').toISOString() }), ...(to && { to: new Date(to + 'T23:59:59.999+07:00').toISOString() }) };
}
