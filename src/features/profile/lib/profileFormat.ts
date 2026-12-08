import dayjs from 'dayjs';
import type { ApiFailure } from '../types';

export function initialsOf(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return words.slice(-2).map((word) => word[0]).join('').toUpperCase() || 'TK';
}

export function formatDateTime(value?: string): string {
  return value && dayjs(value).isValid() ? dayjs(value).format('DD/MM/YYYY HH:mm') : 'Chưa ghi nhận';
}

export const failureOf = (error: unknown) => (error ?? {}) as ApiFailure;

/** Maps server field errors (`body.<field>`) to antd `setFields` entries. */
export function serverFieldErrors(error: unknown) {
  return (failureOf(error).data?.fieldErrors ?? [])
    .map(({ path, message }) => ({ name: path.replace(/^body\./, ''), errors: [message] }))
    .filter(({ name }) => name && !name.includes('.'));
}

export const PHONE_PATTERN = /^$|^[0-9+()\s.-]{6,30}$/;

const ACTION_LABELS: Record<string, string> = {
  read: 'Xem', create: 'Tạo', update: 'Sửa', delete: 'Xoá', post: 'Ghi sổ', approve: 'Duyệt', confirm: 'Xác nhận',
  reverse: 'Đảo ngược', inspect: 'Kiểm tra', execute: 'Thực hiện', dispatch: 'Xuất chuyển', approve_exception: 'Duyệt ngoại lệ',
  select: 'Chọn', record_agreement: 'Ghi nhận thoả thuận', reconcile: 'Đối chiếu', receive: 'Tiếp nhận', mark_read: 'Đánh dấu đã đọc',
  export: 'Xuất dữ liệu', evaluate: 'Đánh giá', decide: 'Quyết định', close: 'Đóng', approve_variance: 'Duyệt chênh lệch',
  activate: 'Kích hoạt', accept: 'Chấp nhận', direct: 'Lập đơn không tham chiếu',
};
export const permissionActionLabel = (action: string) => ACTION_LABELS[action] ?? action;

/** Groups `module:action` codes by module, keeping a stable alphabetical order. */
export function groupPermissions(codes: readonly string[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const code of codes) {
    const [module, ...rest] = code.split(':');
    const action = rest.join(':') || code;
    groups.set(module, [...(groups.get(module) ?? []), action]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}
