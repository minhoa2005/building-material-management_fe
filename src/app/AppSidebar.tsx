import {
  DownOutlined,
  LogoutOutlined,
  RightOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import clsx from 'clsx';
import { useMemo, useState, type CSSProperties, type FC, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { COLORS } from '@config/colors';
import { Avatar, Button, Dropdown, type MenuProps } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  path: string;
  badge?: string | number;
}

export interface MenuGroup {
  key: string;
  label: string;
  icon?: ReactNode;
  path?: string;
  sectionTitle?: string;
  badge?: string | number;
  badgeColor?: string;
  items?: MenuItem[];
}

export interface AppSidebarProps {
  groups: MenuGroup[];
  isOpen: boolean;
  userName?: string;
  userEmail?: string;
  onLogout?: () => void;
  isLoggingOut?: boolean;
}

const AVATAR_STYLE = {
  backgroundColor: COLORS.brand.primaryLight,
  color: COLORS.text.brandDark,
  fontWeight: 600,
  fontSize: 13,
};

const OPEN_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.bg,
  borderRight: `1px solid ${COLORS.sidebar.border}`,
  width: `${COLORS.sidebar.width}px`,
  minWidth: `${COLORS.sidebar.width}px`,
};

const CLOSED_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.bg,
  borderRight: '1px solid transparent',
  width: '0px',
  minWidth: '0px',
};

const SUBITEM_ACTIVE_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.subitemActiveBg,
  color: COLORS.sidebar.subitemActiveText,
  boxShadow: `inset 3px 0 0 ${COLORS.sidebar.subitemActiveBorder}`,
  fontWeight: 500,
};
const SUBITEM_INACTIVE_STYLE: CSSProperties = {
  backgroundColor: 'transparent',
  color: COLORS.sidebar.subitemText,
  fontWeight: 400,
};
const SUBMENU_CONTAINER_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.submenuContainerBg,
  borderBottom: `1px solid ${COLORS.sidebar.submenuDivider}`,
};

export const AppSidebar: FC<AppSidebarProps> = ({
  groups,
  isOpen,
  userName,
  userEmail,
  onLogout,
  isLoggingOut = false,
}) => {
  const location = useLocation();
  const role = useCurrentRole();
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(null);

  const toggleGroup = (key: string): void => {
    setOpenGroupKey((prev) => (prev === key ? null : key));
  };

  const displayName = userName?.trim() || 'Quản trị hệ thống';

  const userInitials = useMemo(() => {
    if (!userName?.trim()) return 'QT';
    const initials = displayName
      .split(' ')
      .filter(Boolean)
      .map((word) => word[0])
      .slice(-2)
      .join('')
      .toUpperCase();
    return initials || 'QT';
  }, [displayName, userName]);

  const menuItems: MenuProps['items'] = useMemo(
    () => [
      {
        key: 'profile',
        icon: <UserOutlined />,
        label: 'Thông tin tài khoản',
      },
      {
        key: 'settings',
        icon: <SettingOutlined />,
        label: 'Cài đặt hệ thống WMSD',
      },
      { type: 'divider' },
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        danger: true,
        label: isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất khỏi hệ thống',
        disabled: isLoggingOut,
        onClick: onLogout,
      },
    ],
    [onLogout, isLoggingOut],
  );

  return (
    <aside
      className="flex h-full flex-col overflow-hidden transition-all duration-300"
      style={isOpen ? OPEN_STYLE : CLOSED_STYLE}
    >
      {/* Navigation List */}
      <nav className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden py-2">
        {groups.map((group) => {
          const hasItems = !!group.items?.length;
          const isGroupOpen = openGroupKey === group.key;
          const isDirectActive = !!group.path && location.pathname === group.path;

          return (
            <div key={group.key} className="flex flex-col">
              {/* Section Header if provided */}
              {group.sectionTitle ? (
                <div className="mx-3 mt-3 mb-1.5 flex items-center justify-between border-t border-border-divider/60 pt-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-text-muted first:mt-0 first:border-t-0 first:pt-1">
                  <span>{group.sectionTitle}</span>
                </div>
              ) : null}

              {!hasItems && group.path ? (
                <Link
                  to={group.path}
                  className={clsx(
                    'mx-2.5 my-0.5 flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13.5px] font-medium transition-all duration-150',
                    isDirectActive
                      ? 'bg-brand text-white shadow-xs font-semibold'
                      : 'text-text-main hover:bg-bg-neutral-pill hover:text-brand',
                  )}
                >
                  {group.icon ? (
                    <span
                      className={clsx(
                        'shrink-0 text-[15px]',
                        isDirectActive ? 'text-white' : 'text-text-secondary',
                      )}
                    >
                      {group.icon}
                    </span>
                  ) : null}
                  <span className="flex-1 truncate">{group.label}</span>
                  {group.badge ? (
                    <span
                      className={clsx(
                        'rounded-full px-2 py-0.5 text-[10.5px] font-bold leading-none',
                        isDirectActive
                          ? 'bg-white/20 text-white'
                          : 'bg-brand-light text-brand',
                      )}
                    >
                      {group.badge}
                    </span>
                  ) : null}
                </Link>
              ) : (
                <div className="flex flex-col">
                  <Button
                    variant="ghost"
                    onClick={() => toggleGroup(group.key)}
                    className="mx-2.5! my-0.5! flex! h-10! w-[calc(100%-20px)]! items-center! justify-start! gap-2.5! rounded-lg! px-3! text-[13.5px]! font-medium! text-text-main! hover:bg-bg-neutral-pill! hover:text-brand! border-0! shadow-none!"
                  >
                    {group.icon ? (
                      <span className="shrink-0 text-[15px] text-text-secondary">
                        {group.icon}
                      </span>
                    ) : null}
                    <span className="flex-1 truncate text-left">{group.label}</span>
                    <span
                      className="text-[10px] leading-none"
                      style={{ color: COLORS.sidebar.caretColor }}
                    >
                      {isGroupOpen ? <DownOutlined /> : <RightOutlined />}
                    </span>
                  </Button>
                  {isGroupOpen && group.items ? (
                    <div className="my-0.5 flex flex-col py-1" style={SUBMENU_CONTAINER_STYLE}>
                      {group.items.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                          <Link
                            key={item.key}
                            to={item.path}
                            className={clsx(
                              'mx-3 my-0.5 flex h-9 items-center rounded-md pl-8 pr-3 text-[13px] transition-colors duration-150',
                              !isActive && 'text-text-secondary hover:bg-bg-neutral-pill hover:text-brand',
                            )}
                            style={isActive ? SUBITEM_ACTIVE_STYLE : SUBITEM_INACTIVE_STYLE}
                          >
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.badge ? (
                              <span className="rounded-full bg-brand-light px-1.5 py-0.5 text-[10px] font-bold text-brand">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* WMSD System Status & Quick Info Widget */}
      <div className="mx-3 mb-2 rounded-xl border border-border-divider bg-bg-app/90 p-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-status-success" />
            </span>
            <span className="text-[11.5px] font-bold text-text-main">Hệ Thống WMSD</span>
          </div>
          <span className="inline-flex items-center rounded bg-status-success-light px-1.5 py-0.5 text-[10px] font-bold text-status-success">
            Trực tuyến
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted">
          <span>Cơ sở dữ liệu</span>
          <span className="font-semibold text-text-main">Thời gian thực</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-text-muted">
          <span>Phiên đăng nhập</span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-border-divider/70 pt-1.5 text-[10.5px] text-text-secondary">
          <span>Quyền hạn:</span>
          <span className="font-bold text-brand">{{ admin: 'Quản trị viên', owner: 'Chủ cửa hàng', warehouse: 'Nhân viên kho', accountant: 'Kế toán', sales: 'Nhân viên bán hàng', '': 'Chưa đăng nhập' }[role]}</span>
        </div>
      </div>

      {/* User profile dropdown at the bottom of the sidebar */}
      <div className="border-t border-border-divider p-3">
        <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="topLeft">
          <div className="flex cursor-pointer select-none items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-bg-neutral-pill">
            <Avatar size={32} style={AVATAR_STYLE} className="shrink-0">
              {userInitials}
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold text-text-main">{displayName}</div>
              {userEmail ? (
                <div className="truncate text-[11px] text-text-muted">{userEmail}</div>
              ) : null}
            </div>
          </div>
        </Dropdown>
      </div>
    </aside>
  );
};
