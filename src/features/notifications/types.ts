export interface NotificationDto {
  id: string;
  title: string;
  message: string;
  occurredAt: string;
  readAt: string | null;
  href: string;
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

export interface NotificationListParams {
  page: number;
  unread: boolean;
}
