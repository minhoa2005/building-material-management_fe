import { branding } from '@config/branding';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import type { FC, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button, Logo } from '@shared/ui';

export interface AppHeaderProps {
  onToggleMenu: () => void;
  isMenuOpen?: boolean;
  title?: string;
  notificationsSlot?: ReactNode;
  /** Global quick search (23/11/2026). */
  searchSlot?: ReactNode;
}

export const AppHeader: FC<AppHeaderProps> = ({ onToggleMenu, isMenuOpen = true, title, notificationsSlot, searchSlot }) => (
  <header className="app-topbar">
    <div className="flex min-w-0 items-center gap-3">
      <Button variant="ghost" icon={isMenuOpen ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
        onClick={onToggleMenu} aria-label="Đóng / Mở menu" aria-expanded={isMenuOpen}
        aria-controls="app-navigation" className="!h-11 !w-11 !p-0 !shrink-0" />
      <Link to="/" className="app-brand" aria-label={branding.appName + ' — Trang chủ'}>
        <Logo width={34} height={34} showText={false} />
        <span><strong>{branding.appName}</strong><small>Quản lý kho vận</small></span>
      </Link>
      {title && <span className="hidden truncate border-l border-border-divider pl-5 text-sm font-semibold md:block">{title}</span>}
    </div>
    <div className="flex shrink-0 items-center gap-3">
      {searchSlot}
      {notificationsSlot}
    </div>
  </header>
);
