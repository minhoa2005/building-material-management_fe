import { App as AntdApp, message as antMessage, notification as antNotification } from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';
import type { NotificationInstance } from 'antd/es/notification/interface';
import { useEffect } from 'react';

const holder: { current: MessageInstance | null } = { current: null };
const notificationHolder: { current: NotificationInstance | null } = { current: null };

/**
 * Mount inside AntdApp so the shared `message` and `notification` helpers use the themed context
 * instances instead of antd's static API (which cannot consume context).
 */
export function MessageBridge() {
  const { message: instance, notification: notifier } = AntdApp.useApp();
  useEffect(() => {
    holder.current = instance;
    notificationHolder.current = notifier;
    return () => {
      if (holder.current === instance) holder.current = null;
      if (notificationHolder.current === notifier) notificationHolder.current = null;
    };
  }, [instance, notifier]);
  return null;
}

const bridged = <T extends object>(current: () => T) => new Proxy({} as T, {
  get(_target, property) {
    const source = current();
    const value = source[property as keyof T];
    return typeof value === 'function' ? value.bind(source) : value;
  },
}) as T;

/** Drop-in replacement for the antd static message; delegates to the themed instance when available. */
export const message = bridged<MessageInstance>(() => holder.current ?? (antMessage as unknown as MessageInstance));

/** Toast in the top-right corner (antd notification), e.g. `notification.success({ message: 'Đã bàn giao hàng' })`. */
export const notification = bridged<NotificationInstance>(() => notificationHolder.current ?? (antNotification as unknown as NotificationInstance));
