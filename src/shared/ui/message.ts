import { App as AntdApp, message as antMessage } from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';
import { useEffect } from 'react';

const holder: { current: MessageInstance | null } = { current: null };

/**
 * Mount inside AntdApp so the shared `message` helper uses the themed context
 * instance instead of antd's static API (which cannot consume context).
 */
export function MessageBridge() {
  const { message: instance } = AntdApp.useApp();
  useEffect(() => {
    holder.current = instance;
    return () => { if (holder.current === instance) holder.current = null; };
  }, [instance]);
  return null;
}

/** Drop-in replacement for the antd static message; delegates to the themed instance when available. */
export const message = new Proxy({} as MessageInstance, {
  get(_target, property: keyof MessageInstance) {
    const source = holder.current ?? (antMessage as unknown as MessageInstance);
    const value = source[property];
    return typeof value === 'function' ? value.bind(source) : value;
  },
}) as MessageInstance;
