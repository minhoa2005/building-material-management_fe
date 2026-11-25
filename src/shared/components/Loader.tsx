import type { FC } from 'react';

import { Spin } from '@shared/ui';

export interface LoaderProps {
  label?: string;
  text?: string;
}

export const Loader: FC<LoaderProps> = ({ label = 'Đang tải...', text }) => (
  // Chiếm hết chỗ trống của khung chứa rồi căn giữa cả hai chiều — trước đây
  // spinner dính góc trên bên trái vì khối chỉ cao bằng chính nó.
  <div
    role="status"
    className="flex h-full min-h-[240px] w-full flex-1 flex-col items-center justify-center gap-3 p-6"
  >
    <Spin size="large" />
    <span className="text-(length:--font-size-sm) text-text-secondary">{text ?? label}</span>
  </div>
);
