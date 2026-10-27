/** Revision 3.3 DTOs; no notification HTTP endpoint is connected yet. */
export type NotificationType = 'LOW_STOCK_AFTER_STOCKTAKE' | 'SALES_SHORTAGE';

export interface NotificationDto {
  _id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  warehouseId?: string;
  sourceDocumentId: string;
  sourceDocumentVersion: number;
  eventKey: string;
  evaluatedAt: string;
  readAt: string | null;
  dedupKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationListDto {
  items: NotificationDto[];
  total: number;
  page: number;
  limit: number;
}

export interface NotificationUnreadCountDto {
  count: number;
}

// Server filters recipient + current source/warehouse permissions on every read.
// Opening a notification reevaluates current stock; readAt never resolves demand.
