export const issueStatuses: Record<string, string> = { PENDING_APPROVAL: 'Chờ Owner duyệt', DRAFT: 'Nháp', PICKED: 'Đã soạn xong', POSTED: 'Đã xuất kho', CANCELLED: 'Đã hủy', OPEN: 'Chờ soạn', PARTIAL: 'Đang soạn', CONFIRMED: 'Đã xác nhận' };
export const issuePath = (id: string) => '/goods-issues/' + encodeURIComponent(id);
export const errorText = (cause: unknown) => (cause as { data?: { message?: string } })?.data?.message || (cause as Error)?.message || 'Không thực hiện được. Kiểm tra kết nối và thử lại.';
export const dateLabel = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
export function issueDateFilters(from: string, to: string) {
  return { ...(from && { from: new Date(from + 'T00:00:00+07:00').toISOString() }), ...(to && { to: new Date(to + 'T23:59:59.999+07:00').toISOString() }) };
}
