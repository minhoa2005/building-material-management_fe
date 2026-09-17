import { LogoutOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, type MenuProps } from 'antd';
import clsx from 'clsx';
import { useMemo, useState, type CSSProperties, type FC, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { COLORS } from '@config/colors';
import { Dropdown } from '@shared/ui';

export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  path: string;
}

export interface MenuGroup {
  key: string;
  label: string;
  icon?: ReactNode;
  path?: string;
  items?: MenuItem[];
}

export interface AppSidebarProps {
  groups: MenuGroup[];
  isOpen: boolean;
  userName?: string;
  userEmail?: string;
  onLogout?: () => void;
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

const ACTIVE_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.activeBg,
  color: COLORS.sidebar.activeText,
};
const INACTIVE_STYLE: CSSProperties = {
  backgroundColor: COLORS.sidebar.itemBg,
  color: COLORS.sidebar.itemText,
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
}) => {
  const location = useLocation();
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(null);

  const toggleGroup = (key: string): void => {
    setOpenGroupKey((prev) => (prev === key ? null : key));
  };

  // fullName tu API co the la chuoi rong, khong phai undefined -> `??` khong do duoc.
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
        disabled: true,
      },
      {
        key: 'settings',
        icon: <SettingOutlined />,
        label: 'Cài đặt giao diện',
        disabled: true,
      },
      { type: 'divider' },
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        danger: true,
        label: 'Đăng xuất',
        onClick: onLogout,
      },
    ],
    [onLogout],
  );

  return (
    <aside
      className="flex h-full flex-col overflow-hidden transition-all duration-300"
      style={isOpen ? OPEN_STYLE : CLOSED_STYLE}
    >
      <nav className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden py-1">
        {groups.map((group) => {
          const hasItems = !!group.items?.length;
          const isGroupOpen = openGroupKey === group.key;
          const isDirectActive = !!group.path && location.pathname === group.path;

          if (!hasItems && group.path) {
            return (
              <Link
                key={group.key}
                to={group.path}
                className={clsx(
                  'flex h-[42px] items-center gap-[11px] px-4 text-[14px] transition-all duration-150',
                  !isDirectActive && 'hover:bg-bg-neutral-pill',
                )}
                style={isDirectActive ? ACTIVE_STYLE : INACTIVE_STYLE}
              >
                {group.icon ? <span className="flex-shrink-0">{group.icon}</span> : null}
                <span className="flex-1 truncate">{group.label}</span>
              </Link>
            );
          }

          return (
            <div key={group.key} className="flex flex-col">
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggleGroup(group.key)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    toggleGroup(group.key);
                  }
                }}
                className="flex h-[42px] cursor-pointer items-center gap-[11px] px-4 text-[14px] transition-all duration-150 hover:bg-bg-neutral-pill"
                style={INACTIVE_STYLE}
              >
                {group.icon ? <span className="flex-shrink-0">{group.icon}</span> : null}
                <span className="flex-1 truncate">{group.label}</span>
                <span
                  className="font-mono text-[11px] leading-none"
                  style={{ color: COLORS.sidebar.caretColor }}
                >
                  {isGroupOpen ? '▾' : '▸'}
                </span>
              </div>
              {isGroupOpen && group.items ? (
                <div className="flex flex-col py-1" style={SUBMENU_CONTAINER_STYLE}>
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.key}
                        to={item.path}
                        className={clsx(
                          'flex h-[40px] items-center pl-[49px] pr-4 text-[13.5px] transition-colors duration-150',
                          !isActive && 'hover:bg-bg-neutral-pill',
                        )}
                        style={isActive ? SUBITEM_ACTIVE_STYLE : SUBITEM_INACTIVE_STYLE}
                      >
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* User profile dropdown at the bottom of the sidebar */}
      <div className="border-t border-border-divider p-3">
        <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="topLeft">
          <div className="flex cursor-pointer select-none items-center gap-2.5 rounded-md p-1.5 transition-colors hover:bg-bg-neutral-pill">
            <Avatar size={30} style={AVATAR_STYLE} className="flex-shrink-0">
              {userInitials}
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-text-main">{displayName}</div>
              {userEmail ? (
                <div className="truncate text-[11.5px] text-text-muted">{userEmail}</div>
              ) : null}
            </div>
          </div>
        </Dropdown>
      </div>
    </aside>
  );
};
