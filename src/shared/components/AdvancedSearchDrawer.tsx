import { CloseOutlined, RedoOutlined, SearchOutlined } from '@ant-design/icons';
import { Drawer, type DrawerProps } from 'antd';
import type { FC, ReactNode } from 'react';

import { Button } from '@shared/ui';

export interface AdvancedSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset?: () => void;
  title?: ReactNode;
  width?: number | string;
  children: ReactNode;
  resetText?: string;
  applyText?: string;
  loading?: boolean;
  extraFooter?: ReactNode;
  className?: string;
}

const DRAWER_STYLES: DrawerProps['styles'] = {
  header: { padding: '16px 20px', borderBottom: '1px solid var(--color-border-divider, #e6e8f0)' },
  body: { padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' },
  footer: { padding: '12px 20px', borderTop: '1px solid var(--color-border-divider, #e6e8f0)' },
};

export const AdvancedSearchDrawer: FC<AdvancedSearchDrawerProps> = ({
  open,
  onClose,
  onApply,
  onReset,
  title = 'Tìm kiếm nâng cao',
  width = 380,
  children,
  resetText = 'Đặt lại',
  applyText = 'Áp dụng',
  loading = false,
  extraFooter,
  className,
}) => {
  const handleApply = (): void => {
    onApply();
    onClose();
  };

  return (
    <Drawer
      title={<span className="text-[15px] font-bold text-text-main">{title}</span>}
      placement="right"
      width={width}
      onClose={onClose}
      open={open}
      className={className}
      closeIcon={<CloseOutlined className="text-text-muted hover:text-text-main" />}
      styles={DRAWER_STYLES}
      footer={
        <div className="flex items-center justify-between gap-3">
          <div>{extraFooter}</div>
          <div className="flex items-center gap-2.5">
            {onReset ? (
              <Button
                variant="outline"
                icon={<RedoOutlined className="text-xs" />}
                onClick={onReset}
                aria-label={resetText}
                className="rounded-md border-border-standard px-4 font-medium text-text-main hover:!border-border-standard hover:!text-text-main"
              >
                {resetText}
              </Button>
            ) : null}
            <Button
              variant="primary"
              icon={<SearchOutlined />}
              loading={loading}
              onClick={handleApply}
              aria-label={applyText}
              className="!bg-brand hover:!bg-brand-hover !border-brand flex items-center gap-1.5 rounded-md px-5 font-medium shadow-sm text-white"
            >
              {applyText}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">{children}</div>
    </Drawer>
  );
};
