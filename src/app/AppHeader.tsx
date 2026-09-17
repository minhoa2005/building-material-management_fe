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

import { branding } from '@config/branding';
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
    <Header className="sticky top-0 z-10 !flex !h-[56px] !items-center !justify-between !bg-bg-card !px-4 !leading-[56px] border-b border-border-divider shadow-2xs">
      {/* Left: Logo, Hamburger Menu & Title */}
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="flex cursor-pointer select-none items-center text-inherit no-underline transition-opacity hover:opacity-85"
          title="Về trang chủ"
        >
          <Logo width={32} height={32} />
        </Link>
        <Button
          variant="ghost"
          icon={isMenuOpen ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
          onClick={onToggleMenu}
          className="!flex items-center justify-center p-0 text-text-secondary hover:!bg-bg-neutral-pill hover:!text-brand"
          title="Đóng / Mở menu"
          aria-label="Đóng / Mở menu"
        />
        <Text
          strong
          className="hidden whitespace-nowrap text-[17px] tracking-tight text-text-main md:inline-block"
        >
          {title ?? branding.headerTitle}
        </Text>
      </div>

      {/* Right: Actions, Notifications, Help & User Profile */}
      <Space size={8} align="center">
        <Tooltip title="Chi nhánh / Đơn vị (chưa có màn hình)">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<BankOutlined className="text-base text-text-secondary" />}
            className="!flex items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Chi nhánh / Đơn vị"
          />
        </Tooltip>

        <Tooltip title="Cài đặt (chưa có màn hình)">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<SettingOutlined className="text-base text-text-secondary" />}
            className="!flex items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Cài đặt"
          />
        </Tooltip>

        <Tooltip title="Lịch nghỉ (chưa có màn hình)">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<CalendarOutlined className="text-base text-text-secondary" />}
            className="!flex items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Lịch nghỉ"
          />
        </Tooltip>

        {notificationsSlot}

        <Tooltip title="Trợ giúp & Hướng dẫn (chưa có màn hình)">
          <Button
            variant="ghost"
            shape="circle"
            disabled
            icon={<QuestionCircleOutlined className="text-base text-text-secondary" />}
            className="!flex items-center justify-center hover:!bg-bg-neutral-pill hover:!text-brand"
            aria-label="Trợ giúp & Hướng dẫn"
          />
        </Tooltip>
      </Space>
    </Header>
  );
};
