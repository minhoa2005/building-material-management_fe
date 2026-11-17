import type { UserLabel } from '@features/stocktakes';

export const UNAVAILABLE = 'Không khả dụng';
const NO_DATA = 'Chưa có dữ liệu';

export function formatDateTime(value?: string | null): string {
  if (!value) return NO_DATA;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Ngày không hợp lệ' : date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

const shortId = (id: string) => `…${id.slice(-6)}`;

/** A missing reference keeps its identity but is never replaced by a fabricated record. */
export const unavailableRef = (id: string) => `${UNAVAILABLE} (${shortId(id)})`;

export function userNameMap(users: UserLabel[] | undefined): Map<string, string> {
  return new Map((users ?? []).map(u => [u.id, u.fullName || u.username || u.id]));
}

export const userName = (names: Map<string, string>, id?: string | null) => (id ? names.get(id) ?? unavailableRef(id) : NO_DATA);
