import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  InfoCircleOutlined,
  SaveOutlined,
  TeamOutlined,
} from '@ant-design/icons';

import { PageHeader } from '@shared/components/PageHeader';
import { Button, Card, message } from '@shared/ui';

import {
  ADMIN_MODULE_SPECS,
  getStoredAccounts,
  getStoredRoleMatrices,
  saveStoredRoleMatrices,
} from './mockData';
import type { PermissionAction, RolePermissionMatrix, StaffRole } from './types';

const ROLE_KEYS: StaffRole[] = ['admin', 'owner', 'sales', 'warehouse', 'accountant'];

export const RolePermissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeRoleKey, setActiveRoleKey] = useState<StaffRole>('admin');

  // Load role matrices and accounts
  const [roleMatrices, setRoleMatrices] = useState<Record<StaffRole, RolePermissionMatrix>>(() =>
    getStoredRoleMatrices(),
  );

  // Track initial state to check isDirty
  const [savedMatrices, setSavedMatrices] = useState<Record<StaffRole, RolePermissionMatrix>>(() =>
    getStoredRoleMatrices(),
  );

  const accounts = useMemo(() => getStoredAccounts(), []);

  // Compute number of accounts assigned to each role
  const roleAccountCounts = useMemo(() => {
    const counts: Record<StaffRole, number> = {
      admin: 0,
      owner: 0,
      sales: 0,
      warehouse: 0,
      accountant: 0,
    };
    accounts.forEach((acc) => {
      (acc.roles || [acc.role]).forEach((r) => {
        if (counts[r] !== undefined) {
          counts[r] += 1;
        }
      });
    });
    return counts;
  }, [accounts]);

  const currentRoleMatrix = roleMatrices[activeRoleKey];

  // Check if current role has unsaved changes
  const isDirty = useMemo(() => {
    return JSON.stringify(roleMatrices[activeRoleKey]) !== JSON.stringify(savedMatrices[activeRoleKey]);
  }, [roleMatrices, savedMatrices, activeRoleKey]);

  // Toggle single action checkbox
  const handleToggleAction = (moduleId: string, action: PermissionAction) => {
    setRoleMatrices((prev) => {
      const currentRole = prev[activeRoleKey];
      const currentModuleActions = currentRole.actions[moduleId] || {};
      const currentVal = Boolean(currentModuleActions[action]);

      return {
        ...prev,
        [activeRoleKey]: {
          ...currentRole,
          actions: {
            ...currentRole.actions,
            [moduleId]: {
              ...currentModuleActions,
              [action]: !currentVal,
            },
          },
        },
      };
    });
  };

  // Toggle all for a column action (view / create / edit / approve)
  const handleToggleAllColumn = (action: PermissionAction) => {
    // Check if all supported modules for this action are currently checked
    const supportedModules = ADMIN_MODULE_SPECS.filter((m) => m.supportedActions.includes(action));
    const allChecked = supportedModules.every(
      (m) => Boolean(currentRoleMatrix.actions[m.moduleId]?.[action]),
    );

    const nextVal = !allChecked;

    setRoleMatrices((prev) => {
      const currentRole = prev[activeRoleKey];
      const updatedActions = { ...currentRole.actions };

      supportedModules.forEach((m) => {
        updatedActions[m.moduleId] = {
          ...updatedActions[m.moduleId],
          [action]: nextVal,
        };
      });

      return {
        ...prev,
        [activeRoleKey]: {
          ...currentRole,
          actions: updatedActions,
        },
      };
    });
  };

  // Save changes
  const handleSave = () => {
    saveStoredRoleMatrices(roleMatrices);
    setSavedMatrices(roleMatrices);
    message.success(
      `Đã lưu cấu hình ma trận phân quyền cho vai trò ${currentRoleMatrix.roleName}! Thay đổi đã áp dụng cho ${roleAccountCounts[activeRoleKey]} tài khoản.`,
    );
  };

  return (
    <div className="p-6 space-y-6 w-full">
      <PageHeader
        title="Vai Trò &amp; Phân Quyền"
        subtitle="Thiết lập ma trận quyền theo 14 module nghiệp vụ và kiểm soát truy cập hệ thống WMSD"
        extra={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/accounts')}
            >
              Danh Sách Tài Khoản
            </Button>
            <Button
              variant="primary"
              icon={<SaveOutlined />}
              disabled={!isDirty}
              onClick={handleSave}
            >
              Lưu Cấu Hình
            </Button>
          </div>
        }
      />

      {/* 2 COLUMNS LAYOUT: Left = Roles list, Right = Permission matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        {/* CỘT TRÁI: Danh sách vai trò */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-3">
          <div className="px-1">
            <h3 className="text-sm font-bold text-text-main flex items-center justify-between">
              <span>Danh Sách Vai Trò</span>
              <span className="text-xs text-text-muted font-normal">{ROLE_KEYS.length} vai trò</span>
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Chọn một vai trò để kiểm tra và tùy chỉnh ma trận quyền hạn tương ứng.
            </p>
          </div>

          <div className="space-y-2.5">
            {ROLE_KEYS.map((rKey) => {
              const r = roleMatrices[rKey];
              const isSelected = rKey === activeRoleKey;
              const assignedCount = roleAccountCounts[rKey];

              return (
                <div
                  key={rKey}
                  onClick={() => setActiveRoleKey(rKey)}
                  className={`cursor-pointer rounded-xl border p-4 transition-all ${
                    isSelected
                      ? 'border-brand bg-brand-light/60 shadow-xs ring-2 ring-brand'
                      : 'border-border-divider bg-white hover:bg-bg-app'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-text-main">{r.roleName}</span>
                      {r.isSystem && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-text-secondary border border-gray-200">
                          Hệ thống
                        </span>
                      )}
                    </div>
                    {isSelected && <CheckCircleFilled className="text-brand text-sm" />}
                  </div>

                  <p className="text-xs text-text-secondary mt-1.5 line-clamp-2">{r.description}</p>

                  <div className="flex items-center justify-between pt-3 mt-3 border-t border-border-divider text-xs text-text-muted">
                    <span className="flex items-center gap-1.5 font-medium text-text-main">
                      <TeamOutlined className="text-brand" /> {assignedCount} tài khoản đang gán
                    </span>
                    <span className="text-[11px] text-text-muted">Không cho xoá</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CỘT PHẢI: Ma trận quyền 14 Module */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <Card className="p-5 border border-border-divider bg-white">
            {/* Header thông tin vai trò */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-border-divider">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-brand">{currentRoleMatrix.roleName}</h2>
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-bg-app border border-border-divider text-text-secondary">
                    {currentRoleMatrix.roleTitle}
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-1">{currentRoleMatrix.description}</p>
              </div>

              {/* Nút lưu */}
              <Button
                variant="primary"
                icon={<SaveOutlined />}
                disabled={!isDirty}
                onClick={handleSave}
              >
                Lưu Thay Đổi
              </Button>
            </div>

            {/* Banner cảnh báo áp dụng N tài khoản */}
            <div className="mb-4 rounded-lg border border-border-divider bg-bg-app/80 p-3 flex items-center justify-between text-xs text-text-main">
              <div className="flex items-center gap-2">
                <InfoCircleOutlined className="text-brand text-sm" />
                <span>
                  Thay đổi phân quyền sẽ lập tức áp dụng cho{' '}
                  <strong className="text-brand">{roleAccountCounts[activeRoleKey]} tài khoản</strong> đang gán vai trò này.
                </span>
              </div>
              {isDirty && (
                <span className="text-status-error font-bold text-[11px]">
                  Có thay đổi chưa lưu
                </span>
              )}
            </div>

            {/* Bảng 14 Module chuẩn M-A05 */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-border-divider">
                <thead className="bg-bg-app border-b border-border-divider text-text-secondary">
                  <tr>
                    <th className="p-3 font-bold text-text-main w-60">Module Nghiệp Vụ</th>

                    {/* Header Cột: Xem */}
                    <th className="p-3 text-center w-28">
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-text-main">Xem</span>
                        <button
                          type="button"
                          onClick={() => handleToggleAllColumn('view')}
                          className="text-[10px] text-brand hover:underline cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                      </div>
                    </th>

                    {/* Header Cột: Tạo */}
                    <th className="p-3 text-center w-28">
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-text-main">Tạo</span>
                        <button
                          type="button"
                          onClick={() => handleToggleAllColumn('create')}
                          className="text-[10px] text-brand hover:underline cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                      </div>
                    </th>

                    {/* Header Cột: Sửa */}
                    <th className="p-3 text-center w-28">
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-text-main">Sửa</span>
                        <button
                          type="button"
                          onClick={() => handleToggleAllColumn('edit')}
                          className="text-[10px] text-brand hover:underline cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                      </div>
                    </th>

                    {/* Header Cột: Duyệt */}
                    <th className="p-3 text-center w-28">
                      <div className="flex flex-col items-center gap-1">
                        <span className="font-bold text-text-main">Duyệt</span>
                        <button
                          type="button"
                          onClick={() => handleToggleAllColumn('approve')}
                          className="text-[10px] text-brand hover:underline cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                      </div>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border-divider">
                  {ADMIN_MODULE_SPECS.map((mod, index) => {
                    const rowBg = index % 2 === 0 ? 'bg-white' : 'bg-bg-app/20';

                    return (
                      <tr key={mod.moduleId} className={`${rowBg} hover:bg-bg-app/60`}>
                        <td className="p-3 font-semibold text-text-main">
                          {mod.moduleName}
                        </td>

                        {(['view', 'create', 'edit', 'approve'] as PermissionAction[]).map((action) => {
                          const isSupported = mod.supportedActions.includes(action);
                          if (!isSupported) {
                            return (
                              <td key={action} className="p-3 text-center text-text-muted">
                                —
                              </td>
                            );
                          }

                          const isChecked = Boolean(
                            currentRoleMatrix.actions[mod.moduleId]?.[action],
                          );

                          return (
                            <td key={action} className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleAction(mod.moduleId, action)}
                                className="w-4 h-4 rounded text-brand focus:ring-brand cursor-pointer"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer action */}
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-border-divider">
              <span className="text-xs text-text-muted">
                {isDirty ? 'Bạn có thay đổi chưa lưu trên ma trận này.' : 'Đã đồng bộ toàn bộ thay đổi.'}
              </span>
              <Button
                variant="primary"
                icon={<SaveOutlined />}
                disabled={!isDirty}
                onClick={handleSave}
              >
                Lưu Cấu Hình
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
