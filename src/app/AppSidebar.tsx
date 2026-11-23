import {
  DownOutlined,
  LogoutOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import clsx from 'clsx';
import { useMemo, useState, type CSSProperties, type FC, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { COLORS } from '@config/colors';
import { Avatar, Dropdown, type MenuProps } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { navigationCaption } from './roleNavigation';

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
  const links = groups.flatMap(group => group.items ?? (group.path ? [{ key: group.key, path: group.path }] : []));
  const activePath = links.filter(item => location.pathname === item.path || location.pathname.startsWith(item.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]?.path;
  const activeGroup = groups.find(group => group.items?.some(item => item.path === activePath))?.key ?? null;
  const [expanded, setExpanded] = useState<{ pathname: string; role: string; key: string | null } | null>(null);
  const expandedForPage = expanded?.pathname === location.pathname && expanded.role === role ? expanded : null;
  const openGroupKey = expandedForPage && (expandedForPage.key === null || groups.some(group => group.key === expandedForPage.key))
    ? expandedForPage.key : activeGroup;
  const toggleGroup = (key: string) => setExpanded({ pathname: location.pathname, role, key: openGroupKey === key ? null : key });

  const navigate = useNavigate();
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
        onClick: () => navigate('/profile'),
      },
      {
        key: 'settings',
        icon: <SettingOutlined />,
        label: 'Cài đặt hệ thống Tân Thương',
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
    [onLogout, isLoggingOut, navigate],
  );

  return (
    <aside
      id="app-navigation" aria-label="Điều hướng chính" className="app-sidebar flex h-full flex-col overflow-hidden transition-all duration-300"
      style={isOpen ? OPEN_STYLE : CLOSED_STYLE}
    >
      <nav aria-label="Menu nghiệp vụ" className="sidebar-navigation flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <div className="sidebar-caption">{navigationCaption(role)}</div>
        {groups.map(group => {
          const hasItems = !!group.items?.length;
          const isGroupOpen = openGroupKey === group.key;
          const isGroupActive = group.items?.some(item => item.path === activePath);
          return <div key={group.key} className="sidebar-group">
            {group.sectionTitle && <div className="sidebar-caption">{group.sectionTitle}</div>}
            {!hasItems && group.path ? <Link to={group.path} aria-current={group.path === activePath ? 'page' : undefined}
              className={clsx('sidebar-top-link', group.path === activePath && 'is-active')}>
              <span aria-hidden="true" className="sidebar-group-icon">{group.icon}</span><span className="sidebar-label">{group.label}</span>
              {group.badge != null && <span className="sidebar-badge">{group.badge}</span>}
            </Link> : <>
              <button type="button" className={clsx('sidebar-group-toggle', isGroupActive && 'has-active', isGroupOpen && 'is-expanded')}
                aria-expanded={isGroupOpen} aria-controls={'sidebar-panel-' + group.key} onClick={() => toggleGroup(group.key)}>
                <span aria-hidden="true" className="sidebar-group-icon">{group.icon}</span><span className="sidebar-label">{group.label}</span>
                <DownOutlined aria-hidden="true" className="sidebar-chevron" />
              </button>
              <div id={'sidebar-panel-' + group.key} hidden={!isGroupOpen} className="sidebar-submenu">
                {group.items?.map(item => <Link key={item.key} to={item.path} aria-current={item.path === activePath ? 'page' : undefined}
                  className={clsx('sidebar-sub-link', item.path === activePath && 'is-active')}>
                  <span className="sidebar-sub-dot" aria-hidden="true" /><span className="sidebar-label">{item.label}</span>
                  {item.badge != null && <span className="sidebar-badge">{item.badge}</span>}
                </Link>)}
              </div>
            </>}
          </div>;
        })}
      </nav>

      <div className="mx-5 mb-3 text-[11px] text-text-muted">{{ admin: 'Quản trị viên', owner: 'Chủ cửa hàng', warehouse: 'Nhân viên kho', accountant: 'Kế toán', sales: 'Nhân viên bán hàng', '': 'Chưa đăng nhập' }[role] ?? 'Vai trò tùy chỉnh'}</div>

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
