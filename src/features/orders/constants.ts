import type { OrderStatus } from './types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Chờ duyệt',
  processing: 'Đang giao hàng',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy đơn',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#d48806',
  processing: '#11025e',
  completed: '#389e0d',
  cancelled: '#cf1322',
};

export const DEFAULT_PAGE_SIZE = 10;
