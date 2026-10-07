import {
  BankOutlined,
  CalendarOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Layout } from 'antd';
import type { FC, ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Logo } from '@shared/components/Logo';
import { Button, Space, Tooltip, Typography } from '@shared/ui';

const { Header } = Layout;
const { Text } = Typography;

export interface AppHeaderProps {
  onToggleMenu: () => void;
  isMenuOpen?: boolean;
  title?: string;
  notificationsSlot?: ReactNode;
}

export const AppHeader: FC<AppHeaderProps> = ({
  onToggleMenu,
  isMenuOpen = true,
  title,
  notificationsSlot,
}) => {
  return (
    <Header className="sticky top-0 z-10 !flex !h-[56px] !items-center !justify-between !bg-bg-header !px-4 !leading-[56px] border-b border-border-divider shadow-2xs">
      {/* Left: Logo, Navigation Toggle & Context Title */}
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="flex cursor-pointer select-none items-center text-inherit no-underline transition-opacity hover:opacity-85"
          title="Về trang chủ Ceratile ERP"
        >
          <Logo width={32} height={32} />
        </Link>

        <div className="mx-0.5 h-5 w-px bg-border-divider" />

        <Button
          variant="ghost"
          icon={isMenuOpen ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
          onClick={onToggleMenu}
          className="!flex !h-8 !w-8 !min-h-8 items-center justify-center p-0 text-text-secondary hover:!bg-bg-neutral-pill hover:!text-brand"
          title="Đóng / Mở menu"
          aria-label="Đóng / Mở menu"
        />

        {title ? (
          <>
            <div className="mx-0.5 hidden h-4 w-px bg-border-divider sm:block" />
            <Text
              strong
              className="hidden whitespace-nowrap text-[15px] font-semibold tracking-tight text-text-main sm:inline-block"
            >
              {title}
            </Text>
          </>
        ) : null}
      </div>

      {/* Right: Quick actions, notifications & support */}
      <Space size={6} align="center">
        <Tooltip title="Chi nhánh / Đơn vị kho">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<BankOutlined className="text-base text-text-secondary" />}
            className="!flex !h-8 !w-8 !min-h-8 items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Chi nhánh / Đơn vị kho"
          />
        </Tooltip>

        <Tooltip title="Cài đặt hệ thống">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<SettingOutlined className="text-base text-text-secondary" />}
            className="!flex !h-8 !w-8 !min-h-8 items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Cài đặt hệ thống"
          />
        </Tooltip>

        <Tooltip title="Lịch nghỉ & Ca làm việc">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<CalendarOutlined className="text-base text-text-secondary" />}
            className="!flex !h-8 !w-8 !min-h-8 items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Lịch nghỉ & Ca làm việc"
          />
        </Tooltip>

        {notificationsSlot}

        <Tooltip title="Trợ giúp & Hướng dẫn sử dụng">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<QuestionCircleOutlined className="text-base text-text-secondary" />}
            className="!flex !h-8 !w-8 !min-h-8 items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Trợ giúp & Hướng dẫn sử dụng"
          />
        </Tooltip>
      </Space>
    </Header>
  );
};
