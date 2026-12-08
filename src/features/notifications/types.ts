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
  nextCursor: string | null;
}

export interface NotificationUnreadCountDto {
  count: number;
}

export interface NotificationListParams {
  page: number;
  unread: boolean;
}
