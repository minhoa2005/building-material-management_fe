/* eslint-disable @typescript-eslint/no-explicit-any */
import { Tag } from 'antd';

export const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export function errText(e: any): string {
  const d = e?.data;
  return (typeof d === 'string' ? d : d?.message ?? d?.error) ?? e?.error ?? e?.message ?? 'Có lỗi xảy ra';
}

const VN = 'Asia/Ho_Chi_Minh';
export const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleDateString('vi-VN', { timeZone: VN }) : '—');
export const fmtDateTime = (v?: string | null) => (v ? new Date(v).toLocaleString('vi-VN', { timeZone: VN }) : '—');
/** YYYY-MM-DD in Vietnam time, for <input type="date">. */
export const dayOf = (v?: string | null) => (v ? new Date(v).toLocaleDateString('en-CA', { timeZone: VN }) : '');
export const toIsoVn = (day: string) => `${day}T00:00:00+07:00`;
export const endOfDayIsoVn = (day: string) => `${day}T23:59:59+07:00`;
export const todayVn = () => dayOf(new Date().toISOString());
export const num = (v: any) => Number(v ?? 0);
export const trimNum = (n: number) => String(parseFloat(n.toFixed(6)));
export const clean = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));

type StatusMap = Record<string, { label: string; color: string }>;
export const SO_STATUS: StatusMap = {
  OPEN: { label: 'Đang xử lý', color: 'blue' }, COMPLETED: { label: 'Hoàn tất', color: 'green' }, CANCELLED: { label: 'Đã hủy', color: 'default' },
};
export const DELIVERY_STATUS: StatusMap = {
  PLANNED: { label: 'Chưa tạo DO', color: 'default' }, DO_CREATED: { label: 'Đã tạo DO', color: 'blue' }, ON_HOLD: { label: 'DO tạm dừng', color: 'orange' },
  ISSUED: { label: 'Đã xuất kho', color: 'cyan' }, HANDED_OVER: { label: 'Đã bàn giao vận chuyển', color: 'green' }, CANCELLED: { label: 'Đã hủy', color: 'default' },
};
export const DO_STATUS: StatusMap = {
  CREATED: { label: 'Đã tạo', color: 'blue' }, ON_HOLD: { label: 'Tạm dừng', color: 'orange' }, ISSUED: { label: 'Đã xuất kho', color: 'cyan' },
  HANDED_OVER: { label: 'Đã bàn giao vận chuyển', color: 'green' }, CANCELLED: { label: 'Đã hủy', color: 'default' },
};

export function StatusTag({ map, value }: { map: StatusMap; value?: string }) {
  const s = value ? map[value] : undefined;
  return <Tag color={s?.color ?? 'default'}>{s?.label ?? value ?? '—'}</Tag>;
}
