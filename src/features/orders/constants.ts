import type { OrderStatus } from './types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'default',
  processing: '#11025e',
  completed: '#0a013b',
  cancelled: 'default',
};

export const DEFAULT_PAGE_SIZE = 10;
