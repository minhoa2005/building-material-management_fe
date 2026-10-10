import React, { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  EditOutlined,
  KeyOutlined,
  LockOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  UnlockOutlined,
} from '@ant-design/icons';

import { Button, Card, Checkbox, Dialog, Input, Select, Table, Tabs, message, type ColumnsType } from '@shared/ui';
import {
  ADMIN_MODULE_SPECS,
  CERATILE_FACILITIES,
  addAccountActivityLog,
  getAccountById,
  getStoredAccounts,
  getStoredRoleMatrices,
  saveAccount,
} from '@features/accounts/mockData';
import type {
  ActivityLogItem,
  ModulePermissionSpec,
  PermissionAction,
  StaffAccount,
  StaffRole,
} from '@features/accounts/types';


const ROLE_NAMES: Record<StaffRole, string> = {
  admin: 'Quản trị viên (Admin)',
  owner: 'Chủ cửa hàng (Store Owner)',
  sales: 'Bán hàng (Sales Staff)',
  warehouse: 'Thủ kho (Inventory Staff)',
  accountant: 'Kế toán (Accountant)',
};

export const AccountDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Load account
  const account = useMemo(() => {
    if (!id) return undefined;
    return getAccountById(id);
  }, [id]);

  // Tab state: 'info' | 'roles' | 'logs'
  const [activeTab, setActiveTab] = useState<'info' | 'roles' | 'logs'>('info');

  // Edit mode in Tab Info (or auto-open if ?edit=1)
  const [isEditing, setIsEditing] = useState<boolean>(searchParams.get('edit') === '1');

  // Info Edit form state
  const [editFullName, setEditFullName] = useState(account?.fullName || '');
  const [editEmail, setEditEmail] = useState(account?.email || '');
  const [editPhone, setEditPhone] = useState(account?.phone || '');
  const [editDob, setEditDob] = useState(account?.dob || '');
  const [editAddress, setEditAddress] = useState(account?.address || '');
  const [editDepartment, setEditDepartment] = useState(account?.department || account?.facility || '');
  const [editWarehouses, setEditWarehouses] = useState<string[]>(
    account?.assignedWarehouses || ['Kho Tổng Long Biên'],
  );
  const [editNotes, setEditNotes] = useState(account?.notes || '');

  // Role management state
  const [selectedRoleToAdd, setSelectedRoleToAdd] = useState<StaffRole>('sales');

  // Custom permission overrides state: key format: `${moduleId}.${action}`
  const [permissionOverrides, setPermissionOverrides] = useState<Record<string, boolean>>(
    account?.customPermissionOverrides || {},
  );

  // Modals
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [lockReasonInput, setLockReasonInput] = useState('');
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [newGeneratedPassword, setNewGeneratedPassword] = useState<string | null>(null);

  // Activity logs filters
  const [logSearchText, setLogSearchText] = useState('');
  const [logDateFrom, setLogDateFrom] = useState('');
  const [logDateTo, setLogDateTo] = useState('');

  // Compute effective permissions matrix from assigned roles + overrides (unconditional hook)
  const effectiveMatrix = useMemo(() => {
    const roleMatrices = getStoredRoleMatrices();
    const result: Record<string, Partial<Record<PermissionAction, { enabled: boolean; isOverridden: boolean }>>> = {};
    const roles = account?.roles || [];

    ADMIN_MODULE_SPECS.forEach((mod) => {
      result[mod.moduleId] = {};
      mod.supportedActions.forEach((action) => {
        let roleHas = false;
        for (const r of roles) {
          const m = roleMatrices[r];
          if (m?.actions?.[mod.moduleId]?.[action]) {
            roleHas = true;
            break;
          }
        }

        const overrideKey = `${mod.moduleId}.${action}`;
        const hasOverride = overrideKey in permissionOverrides;
        const finalEnabled = hasOverride ? permissionOverrides[overrideKey] : roleHas;

        result[mod.moduleId][action] = {
          enabled: finalEnabled,
          isOverridden: hasOverride,
        };
      });
    });

    return result;
  }, [account?.roles, permissionOverrides]);

  // Filtered Activity Logs (unconditional hook)
  const filteredLogs = useMemo(() => {
    const logs = account?.activityLogs || [];
    return logs.filter((item) => {
      if (logSearchText) {
        const q = logSearchText.toLowerCase();
        const match =
          item.action.toLowerCase().includes(q) ||
          item.performedBy.toLowerCase().includes(q) ||
          (item.details && item.details.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (logDateFrom && item.timestamp < logDateFrom) return false;
      if (logDateTo && item.timestamp > `${logDateTo} 23:59:59`) return false;
      return true;
    });
  }, [account?.activityLogs, logSearchText, logDateFrom, logDateTo]);

  if (!account) {
    return (
      <div className="p-6 text-center w-full">
        <Card className="p-8">
          <p className="text-base text-text-muted mb-4">Không tìm thấy tài khoản nhân viên {id}.</p>
          <Button variant="primary" onClick={() => navigate('/accounts')}>
            Quay Về Danh Sách Tài Khoản
          </Button>
        </Card>
      </div>
    );
  }


  // Current logged in user info (mock check)
  const currentLoggedInUser = (() => {
    try {
      const raw = localStorage.getItem('tile_erp_user');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { email: 'admin@ceratile.vn', role: 'admin' };
  })();

  const isSelfAccount =
    account.username === 'admin' ||
    account.email === currentLoggedInUser.email ||
    account.username === currentLoggedInUser.username;

  // Maximum dob calculation (18 years old)
  const maxDobDate = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().split('T')[0];
  })();

  // Handle Save Info changes
  const handleSaveInfo = () => {
    if (!editFullName.trim() || editFullName.trim().length < 2) {
      message.error('Họ và tên bắt buộc từ 2 đến 100 ký tự.');
      return;
    }
    if (!editEmail.trim()) {
      message.error('Email không được để trống.');
      return;
    }

    const updatedAccount: StaffAccount = {
      ...account,
      fullName: editFullName.trim(),
      email: editEmail.trim(),
      phone: editPhone.trim() || account.phone,
      dob: editDob || undefined,
      address: editAddress.trim() || undefined,
      department: editDepartment,
      facility: editDepartment,
      assignedWarehouses: account.roles.includes('warehouse') ? editWarehouses : undefined,
      notes: editNotes.trim(),
    };

    saveAccount(updatedAccount);
    addAccountActivityLog(account.id, {
      action: 'Cập nhật thông tin tài khoản',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Chỉnh sửa thông tin hồ sơ nhân sự (Email: ${editEmail}, SĐT: ${editPhone})`,
    });

    setIsEditing(false);
    message.success('Cập nhật thông tin tài khoản thành công!');
  };

  // Handle Lock Account
  const handleLockAccount = () => {
    if (isSelfAccount) {
      message.error('Không được phép tự khoá tài khoản đang đăng nhập.');
      return;
    }
    if (!lockReasonInput.trim()) {
      message.error('Vui lòng nhập lý do khoá tài khoản.');
      return;
    }

    const reason = lockReasonInput.trim();
    const updated: StaffAccount = {
      ...account,
      status: 'inactive',
      lockReason: reason,
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Khoá tài khoản',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Lý do: ${reason}`,
    });

    setIsLockModalOpen(false);
    setLockReasonInput('');
    message.success(`Đã khoá tài khoản ${account.id} (${account.fullName}) thành công.`);
  };

  // Handle Unlock Account
  const handleUnlockAccount = () => {
    const updated: StaffAccount = {
      ...account,
      status: 'active',
      lockReason: undefined,
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Mở khoá tài khoản',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: 'Khôi phục trạng thái hoạt động bình thường',
    });

    setIsUnlockModalOpen(false);
    message.success(`Đã mở khoá tài khoản ${account.id} (${account.fullName}) thành công.`);
  };

  // Handle Reset Password
  const handleResetPassword = () => {
    const charsUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const charsLower = 'abcdefghijkmnpqrstuvwxyz';
    const charsDigits = '23456789';
    const charsSpecial = '@#$%&*';
    let res = '';
    res += charsUpper[Math.floor(Math.random() * charsUpper.length)];
    res += charsUpper[Math.floor(Math.random() * charsUpper.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];
    res += charsSpecial[Math.floor(Math.random() * charsSpecial.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];

    const updated: StaffAccount = {
      ...account,
      mustChangePasswordOnFirstLogin: true,
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Đặt lại mật khẩu',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: 'Sinh mật khẩu tạm ngẫu nhiên và bật cờ bắt buộc đổi mật khẩu lần đầu',
    });

    setNewGeneratedPassword(res);
  };

  // Remove Role
  const handleRemoveRole = (roleToRemove: StaffRole) => {
    // Check if removing the last admin in the whole system
    if (roleToRemove === 'admin') {
      const allAccounts = getStoredAccounts();
      const adminCount = allAccounts.filter((a) => a.roles.includes('admin')).length;
      if (adminCount <= 1) {
        message.error('Không được phép gỡ vai trò Quản trị viên (Admin) cuối cùng của hệ thống.');
        return;
      }
    }

    if (account.roles.length <= 1) {
      message.error('Tài khoản phải duy trì ít nhất 1 vai trò.');
      return;
    }

    const nextRoles = account.roles.filter((r) => r !== roleToRemove);
    const updated: StaffAccount = {
      ...account,
      roles: nextRoles,
      role: nextRoles[0],
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Gỡ vai trò',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Gỡ vai trò [${ROLE_NAMES[roleToRemove]}] khỏi tài khoản`,
    });

    message.success(`Đã gỡ vai trò ${ROLE_NAMES[roleToRemove]} thành công.`);
  };

  // Add Role
  const handleAddRole = () => {
    if (account.roles.includes(selectedRoleToAdd)) {
      message.warning('Tài khoản đã có vai trò này.');
      return;
    }

    const nextRoles = [...account.roles, selectedRoleToAdd];
    const updated: StaffAccount = {
      ...account,
      roles: nextRoles,
      role: nextRoles[0],
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Thêm vai trò',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Gán thêm vai trò [${ROLE_NAMES[selectedRoleToAdd]}] cho tài khoản`,
    });

    message.success(`Đã thêm vai trò ${ROLE_NAMES[selectedRoleToAdd]} thành công.`);
  };

  const handleToggleOverride = (moduleId: string, action: PermissionAction) => {
    const overrideKey = `${moduleId}.${action}`;
    const currentObj = effectiveMatrix[moduleId]?.[action];
    const currentVal = currentObj?.enabled ?? false;
    const nextVal = !currentVal;

    setPermissionOverrides((prev) => ({
      ...prev,
      [overrideKey]: nextVal,
    }));
  };

  const handleSavePermissionOverrides = () => {
    const updated: StaffAccount = {
      ...account,
      customPermissionOverrides: permissionOverrides,
    };

    saveAccount(updated);
    addAccountActivityLog(account.id, {
      action: 'Ghi đè quyền riêng',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Cập nhật ${Object.keys(permissionOverrides).length} mục quyền ghi đè riêng`,
    });

    message.success('Đã lưu cấu hình quyền ghi đè riêng thành công!');
  };


  const logColumns: ColumnsType<ActivityLogItem> = [
    {
      key: 'column-0',
      title: <>Thời gian</>,
      align: 'left',
      fixed: 'left',
      render: (_, log) => (<div className="font-mono text-text-secondary">{log.timestamp}</div>),
    },
    {
      key: 'column-1',
      title: <>Hành động</>,
      align: 'left',
      render: (_, log) => (<div className="font-semibold text-brand">{log.action}</div>),
    },
    {
      key: 'column-2',
      title: <>Người thực hiện</>,
      align: 'left',
      render: (_, log) => (<div className="font-mono text-text-main">@{log.performedBy}</div>),
    },
    {
      key: 'column-3',
      title: <>Địa chỉ IP</>,
      align: 'left',
      render: (_, log) => (<div className="font-mono text-text-muted">{log.ipAddress}</div>),
    },
    {
      key: 'column-4',
      title: <>Thiết bị</>,
      align: 'left',
      render: (_, log) => (<div className="text-text-secondary">{log.device}</div>),
    },
    {
      key: 'column-5',
      title: <>Chi tiết thay đổi</>,
      align: 'left',
      render: (_, log) => (<div className="text-text-main">{log.details || '—'}</div>),
    },
  ];

  const permissionColumns: ColumnsType<ModulePermissionSpec> = [
    {
      key: 'moduleName',
      title: 'Phân Hệ / Module',
      dataIndex: 'moduleName',
      width: 240,
      render: (name: string) => <span className="font-semibold text-text-main">{name}</span>,
    },
    {
      key: 'view',
      title: 'Xem (View)',
      align: 'center',
      width: 110,
      render: (_, mod) => {
        const isSupported = mod.supportedActions.includes('view');
        if (!isSupported) return <span className="text-text-muted">—</span>;
        const permState = effectiveMatrix[mod.moduleId]?.['view'];
        const isEnabled = Boolean(permState?.enabled);
        const isOverridden = Boolean(permState?.isOverridden);
        return (
          <div className="inline-flex items-center gap-1.5 justify-center">
            <Checkbox
              checked={isEnabled}
              onChange={() => handleToggleOverride(mod.moduleId, 'view')}
              aria-label={`${mod.moduleName} - view`}
            />
            {isOverridden && (
              <span className="text-[10px] text-brand font-bold bg-brand-light/70 px-1 rounded">
                Riêng
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'create',
      title: 'Tạo (Create)',
      align: 'center',
      width: 110,
      render: (_, mod) => {
        const isSupported = mod.supportedActions.includes('create');
        if (!isSupported) return <span className="text-text-muted">—</span>;
        const permState = effectiveMatrix[mod.moduleId]?.['create'];
        const isEnabled = Boolean(permState?.enabled);
        const isOverridden = Boolean(permState?.isOverridden);
        return (
          <div className="inline-flex items-center gap-1.5 justify-center">
            <Checkbox
              checked={isEnabled}
              onChange={() => handleToggleOverride(mod.moduleId, 'create')}
              aria-label={`${mod.moduleName} - create`}
            />
            {isOverridden && (
              <span className="text-[10px] text-brand font-bold bg-brand-light/70 px-1 rounded">
                Riêng
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'edit',
      title: 'Sửa (Edit)',
      align: 'center',
      width: 110,
      render: (_, mod) => {
        const isSupported = mod.supportedActions.includes('edit');
        if (!isSupported) return <span className="text-text-muted">—</span>;
        const permState = effectiveMatrix[mod.moduleId]?.['edit'];
        const isEnabled = Boolean(permState?.enabled);
        const isOverridden = Boolean(permState?.isOverridden);
        return (
          <div className="inline-flex items-center gap-1.5 justify-center">
            <Checkbox
              checked={isEnabled}
              onChange={() => handleToggleOverride(mod.moduleId, 'edit')}
              aria-label={`${mod.moduleName} - edit`}
            />
            {isOverridden && (
              <span className="text-[10px] text-brand font-bold bg-brand-light/70 px-1 rounded">
                Riêng
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'approve',
      title: 'Duyệt (Approve)',
      align: 'center',
      width: 110,
      render: (_, mod) => {
        const isSupported = mod.supportedActions.includes('approve');
        if (!isSupported) return <span className="text-text-muted">—</span>;
        const permState = effectiveMatrix[mod.moduleId]?.['approve'];
        const isEnabled = Boolean(permState?.enabled);
        const isOverridden = Boolean(permState?.isOverridden);
        return (
          <div className="inline-flex items-center gap-1.5 justify-center">
            <Checkbox
              checked={isEnabled}
              onChange={() => handleToggleOverride(mod.moduleId, 'approve')}
              aria-label={`${mod.moduleName} - approve`}
            />
            {isOverridden && (
              <span className="text-[10px] text-brand font-bold bg-brand-light/70 px-1 rounded">
                Riêng
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* HEADER: Avatar, Mã NV, Họ Tên, Tag Trạng thái & Action buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-divider pb-5">
        <div className="flex items-center gap-4">
          <Button variant="outline" icon={<ArrowLeftOutlined />} onClick={() => navigate('/accounts')}>
            Danh sách
          </Button>

          <div className="w-12 h-12 rounded-xl bg-brand text-white flex items-center justify-center font-bold text-lg shadow-xs">
            {account.fullName.charAt(0).toUpperCase()}
          </div>

          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-text-main">{account.fullName}</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-bg-app border border-border-divider font-semibold text-text-secondary">
                {account.id}
              </span>
              {account.status === 'active' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                  <CheckCircleOutlined className="text-xs" /> Đang hoạt động
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
                  <CloseCircleOutlined className="text-xs" /> Đã khoá
                </span>
              )}
            </div>
            <div className="text-xs text-text-muted mt-1">
              Tên đăng nhập: <strong className="text-text-main font-mono">@{account.username}</strong> • Email: {account.email} • Tạo ngày: {account.createdAt}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            icon={<KeyOutlined />}
            onClick={handleResetPassword}
          >
            Đặt Lại Mật Khẩu
          </Button>

          {account.status === 'active' ? (
            <Button
              variant="outline"
              icon={<LockOutlined />}
              className="text-status-error hover:bg-red-50 border-red-200"
              onClick={() => {
                if (isSelfAccount) {
                  message.error('Không được phép tự khoá tài khoản của chính mình.');
                  return;
                }
                setIsLockModalOpen(true);
              }}
            >
              Khoá Tài Khoản
            </Button>
          ) : (
            <Button
              variant="primary"
              icon={<UnlockOutlined />}
              onClick={() => setIsUnlockModalOpen(true)}
            >
              Mở Khoá Tài Khoản
            </Button>
          )}
        </div>
      </div>

      {/* 3 TABS NAVIGATION */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k as 'info' | 'roles' | 'logs')}
        items={[
          {
            key: 'info',
            label: 'Thông Tin Cá Nhân & Tài Khoản',
          },
          {
            key: 'roles',
            label: 'Vai Trò & Phân Quyền',
          },
          {
            key: 'logs',
            label: `Nhật Ký Hoạt Động (${account.activityLogs?.length || 0})`,
          },
        ]}
      />

      {/* TAB 1: THÔNG TIN */}
      {activeTab === 'info' && (
        <Card className="p-6 border border-border-divider bg-white">
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-border-divider">
            <div>
              <h3 className="text-base font-bold text-brand">Hồ Sơ Nhân Sự &amp; Tài Khoản</h3>
              <p className="text-xs text-text-muted">
                {isEditing
                  ? 'Chế độ chỉnh sửa thông tin hồ sơ (Mã NV và Tên đăng nhập cố định)'
                  : 'Chế độ xem chi tiết thông tin hồ sơ nhân viên'}
              </p>
            </div>
            {!isEditing ? (
              <Button
                variant="primary"
                icon={<EditOutlined />}
                onClick={() => setIsEditing(true)}
              >
                Sửa Thông Tin
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Hủy Bỏ
                </Button>
                <Button variant="primary" icon={<SaveOutlined />} onClick={handleSaveInfo}>
                  Lưu Thay Đổi
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Field: Mã nhân viên (Readonly) */}
            <div>
              <label className="text-xs font-semibold text-text-secondary block mb-1">
                Mã nhân viên (Không cho sửa):
              </label>
              <div className="p-2.5 rounded-lg bg-bg-app border border-border-divider font-mono text-sm font-bold text-text-main">
                {account.id}
              </div>
            </div>

            {/* Field: Tên đăng nhập (Readonly) */}
            <div>
              <label className="text-xs font-semibold text-text-secondary block mb-1">
                Tên đăng nhập (Username - Không cho sửa):
              </label>
              <div className="p-2.5 rounded-lg bg-bg-app border border-border-divider font-mono text-sm font-bold text-text-main">
                @{account.username}
              </div>
            </div>

            {/* Field: Họ và tên */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Họ và tên <span className="text-status-error">*</span>:
              </label>
              {isEditing ? (
                <Input
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.fullName}
                </div>
              )}
            </div>

            {/* Field: Email */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Email công vụ <span className="text-status-error">*</span>:
              </label>
              {isEditing ? (
                <Input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.email}
                </div>
              )}
            </div>

            {/* Field: Số điện thoại */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Số điện thoại liên hệ:
              </label>
              {isEditing ? (
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.phone || 'Chưa cập nhật'}
                </div>
              )}
            </div>

            {/* Field: Ngày sinh */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Ngày sinh:
              </label>
              {isEditing ? (
                <Input
                  type="date"
                  max={maxDobDate}
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.dob || 'Chưa cập nhật'}
                </div>
              )}
            </div>

            {/* Field: Địa chỉ */}
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-text-main block mb-1">
                Địa chỉ:
              </label>
              {isEditing ? (
                <Input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.address || 'Chưa cập nhật'}
                </div>
              )}
            </div>

            {/* Field: Cơ sở công tác / Kho phụ trách */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Cơ sở làm việc chính:
              </label>
              {isEditing ? (
                <Select
                  value={editDepartment}
                  onChange={(v) => setEditDepartment(v)}
                  className="w-full !h-10"
                  options={CERATILE_FACILITIES.map((f) => ({ value: f.value, label: f.label }))}
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.facility || account.department || 'Văn Phòng Điều Hành'}
                </div>
              )}
            </div>

            {/* Field: Kho phụ trách (khi có vai trò warehouse) */}
            {account.roles.includes('warehouse') && (
              <div>
                <label className="text-xs font-semibold text-text-main block mb-1">
                  Kho phụ trách (Inventory Staff):
                </label>
                {isEditing ? (
                  <div className="flex flex-wrap gap-2">
                    {CERATILE_FACILITIES.filter((f) => f.type === 'warehouse').map((f) => {
                      const isChecked = editWarehouses.includes(f.value);
                      return (
                        <Button
                          key={f.value}
                          variant={isChecked ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => {
                            if (isChecked) {
                              if (editWarehouses.length > 1) {
                                setEditWarehouses(editWarehouses.filter((w) => w !== f.value));
                              } else {
                                message.warning('Thủ kho phải phụ trách ít nhất 1 kho.');
                              }
                            } else {
                              setEditWarehouses([...editWarehouses, f.value]);
                            }
                          }}
                          className="!h-7 !px-2.5 !text-xs font-medium"
                        >
                          {f.value}
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                    {(account.assignedWarehouses || ['Kho Tổng Long Biên']).join(', ')}
                  </div>
                )}
              </div>
            )}

            {/* Field: Bắt buộc đổi MK lần đầu */}
            <div>
              <label className="text-xs font-semibold text-text-main block mb-1">
                Cờ bảo mật mật khẩu:
              </label>
              <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main flex items-center justify-between">
                <span>Bắt buộc đổi mật khẩu lần đầu:</span>
                <span className={`font-bold ${account.mustChangePasswordOnFirstLogin ? 'text-brand' : 'text-text-muted'}`}>
                  {account.mustChangePasswordOnFirstLogin ? 'Đang BẬT' : 'Đã TẮT'}
                </span>
              </div>
            </div>


            {/* Field: Ghi chú */}
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-text-main block mb-1">
                Ghi chú điều động / công vụ:
              </label>
              {isEditing ? (
                <Input
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="!h-10"
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-border-divider bg-white text-sm font-medium text-text-main">
                  {account.notes || 'Không có ghi chú'}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* TAB 2: VAI TRÒ & PHÂN QUYỀN */}
      {activeTab === 'roles' && (
        <div className="space-y-6">
          {/* Card 1: Vai trò đang gán */}
          <Card className="p-6 border border-border-divider bg-white">
            <h3 className="text-base font-bold text-brand mb-3">1. Vai Trò Nghiệp Vụ Đang Gán</h3>
            <p className="text-xs text-text-muted mb-4">
              Nhân viên có thể được cấp nhiều vai trò đồng thời. Quyền hạn sẽ được tổng hợp từ tất cả các vai trò.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-6">
              {account.roles.map((r) => (
                <div
                  key={r}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-light/60 border border-brand text-brand font-bold text-xs"
                >
                  <SafetyCertificateOutlined />
                  <span>{ROLE_NAMES[r]}</span>
                  {account.roles.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveRole(r)}
                      className="!h-auto !min-h-0 !p-0 ml-1 !text-text-muted hover:!text-status-error text-sm font-bold"
                      title="Gỡ vai trò"
                    >
                      ×
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {/* Thêm vai trò */}
            <div className="flex items-center gap-3 pt-4 border-t border-border-divider">
              <span className="text-xs font-semibold text-text-main">Thêm vai trò mới:</span>
              <Select
                value={selectedRoleToAdd}
                onChange={(val) => setSelectedRoleToAdd(val as StaffRole)}
                className="w-72 !h-9"
                options={(Object.keys(ROLE_NAMES) as StaffRole[])
                  .filter((r) => !account.roles.includes(r))
                  .map((r) => ({ value: r, label: ROLE_NAMES[r] }))}
              />
              <Button
                variant="primary"
                icon={<PlusOutlined />}
                onClick={handleAddRole}
                disabled={account.roles.includes(selectedRoleToAdd)}
              >
                Gán Vai Trò
              </Button>
            </div>
          </Card>

          {/* Card 2: Ma trận quyền hiệu lực & Quyền ghi đè riêng */}
          <Card className="p-6 border border-border-divider bg-white">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-border-divider">
              <div>
                <h3 className="text-base font-bold text-brand">2. Ma Trận Quyền Hiệu Lực &amp; Ghi Đè Riêng</h3>
                <p className="text-xs text-text-muted">
                  Bảng tổng hợp quyền từ các vai trò gán. Bạn có thể bật/tắt công tắc để ghi đè quyền riêng cho tài khoản này.
                </p>
              </div>
              <Button variant="primary" icon={<SaveOutlined />} onClick={handleSavePermissionOverrides}>
                Lưu Quyền Ghi Đè
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table<ModulePermissionSpec>
                rowKey="moduleId"
                columns={permissionColumns}
                dataSource={ADMIN_MODULE_SPECS}
                pagination={false}
                scroll={{ x: 700 }}
              />
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: NHẬT KÝ HOẠT ĐỘNG */}
      {activeTab === 'logs' && (
        <Card className="p-6 border border-border-divider bg-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-4 border-b border-border-divider">
            <div>
              <h3 className="text-base font-bold text-brand">Nhật Ký Thao Tác Hệ Thống</h3>
              <p className="text-xs text-text-muted">
                Truy vết toàn bộ hành động bảo mật, đăng nhập và thay đổi quyền hạn đối với tài khoản {account.id}.
              </p>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Input
                placeholder="Tìm hành động, người thực hiện..."
                value={logSearchText}
                onChange={(e) => setLogSearchText(e.target.value)}
                className="w-56 !h-9"
              />
              <Input
                type="date"
                value={logDateFrom}
                onChange={(e) => setLogDateFrom(e.target.value)}
                className="!h-9 !w-36 text-xs"
                title="Từ ngày"
              />
              <span className="text-xs text-text-muted">-</span>
              <Input
                type="date"
                value={logDateTo}
                onChange={(e) => setLogDateTo(e.target.value)}
                className="!h-9 !w-36 text-xs"
                title="Đến ngày"
              />
              {(logSearchText || logDateFrom || logDateTo) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setLogSearchText('');
                    setLogDateFrom('');
                    setLogDateTo('');
                  }}
                >
                  Xoá lọc
                </Button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table<ActivityLogItem>
            rowKey="id"
            columns={logColumns}
            dataSource={filteredLogs}
            pagination={false}
            scroll={{ x: 900 }}
            locale={{ emptyText: <>Không có bản ghi nhật ký hoạt động nào phù hợp.</> }}
          />
          </div>
        </Card>
      )}

      {/* DIALOG: KHOÁ TÀI KHOẢN (Yêu cầu nhập lý do) */}
      <Dialog
        open={isLockModalOpen}
        onClose={() => setIsLockModalOpen(false)}
        title="Xác nhận khoá tài khoản nhân viên"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Bạn đang yêu cầu khoá tài khoản <strong>{account.fullName}</strong> ({account.id}).
            Sau khi khoá, nhân viên sẽ không thể đăng nhập vào bất kỳ phân hệ nào của Ceratile ERP.
          </p>

          <div>
            <label className="text-xs font-semibold text-text-main block mb-1.5">
              Lý do khoá tài khoản <span className="text-status-error">*</span>:
            </label>
            <Input
              placeholder="Nhập lý do khoá (Ví dụ: Chuyển địa bàn công tác, Nghỉ việc...)"
              value={lockReasonInput}
              onChange={(e) => setLockReasonInput(e.target.value)}
              className="!h-10"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" onClick={() => setIsLockModalOpen(false)}>
              Hủy Bỏ
            </Button>
            <Button
              variant="primary"
              className="bg-status-error hover:bg-status-error/90 border-transparent text-white"
              onClick={handleLockAccount}
            >
              Xác Nhận Khoá
            </Button>
          </div>
        </div>
      </Dialog>

      {/* DIALOG: MỞ KHOÁ TÀI KHOẢN */}
      <Dialog
        open={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        title="Xác nhận mở khoá tài khoản nhân viên"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Bạn có chắc chắn muốn mở khoá tài khoản <strong>{account.fullName}</strong> ({account.id})?
            Tài khoản sẽ được chuyển lại sang trạng thái <strong>Đang hoạt động</strong>.
          </p>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" onClick={() => setIsUnlockModalOpen(false)}>
              Hủy Bỏ
            </Button>
            <Button variant="primary" onClick={handleUnlockAccount}>
              Xác Nhận Mở Khoá
            </Button>
          </div>
        </div>
      </Dialog>

      {/* DIALOG: HIỂN THỊ MẬT KHẨU TẠM MỚI KHI RESET */}
      <Dialog
        open={Boolean(newGeneratedPassword)}
        onClose={() => setNewGeneratedPassword(null)}
        title="Mật khẩu khởi tạo lại thành công"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Mật khẩu tạm thời cho tài khoản <strong>@{account.username}</strong> đã được sinh mới.
            Nhân viên sẽ bắt buộc phải đổi mật khẩu khi đăng nhập lần đầu.
          </p>

          <div className="p-3 rounded-lg bg-bg-app border border-border-divider flex items-center justify-between">
            <span className="font-mono text-base font-bold text-brand tracking-wider">
              {newGeneratedPassword}
            </span>
            <Button
              variant="outline"
              icon={<CopyOutlined />}
              onClick={() => {
                if (newGeneratedPassword) {
                  navigator.clipboard.writeText(newGeneratedPassword);
                  message.success('Đã sao chép mật khẩu vào bộ nhớ tạm!');
                }
              }}
            >
              Sao Chép
            </Button>
          </div>

          <div className="flex justify-end pt-3">
            <Button variant="primary" onClick={() => setNewGeneratedPassword(null)}>
              Đóng Cửa Sổ
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
