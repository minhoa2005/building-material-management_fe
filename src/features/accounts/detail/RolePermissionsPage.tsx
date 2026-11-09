import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  InfoCircleOutlined,
  SaveOutlined,
  TeamOutlined,
} from '@ant-design/icons';

import { Button, Card, Checkbox, PageHeader, Table, message, type ColumnsType } from '@shared/ui';

import { ADMIN_MODULE_SPECS, getStoredRoleMatrices } from '@features/accounts/mockData';
import {
  useGetRolesQuery,
  useUpdateRolePermissionsMutation,
} from '@features/accounts/api/accountsApi';
import type { ModulePermissionSpec, PermissionAction, RolePermissionMatrix, StaffRole } from '@features/accounts/types';

const ROLE_KEYS: StaffRole[] = ['admin', 'owner', 'sales', 'warehouse', 'accountant'];

/**
 * Ánh xạ giữa module + action trên giao diện với các permission code thực tế trong database MongoDB
 */
const MODULE_ACTION_TO_BACKEND_PERMS: Record<string, Partial<Record<PermissionAction, string[]>>> = {
  products: {
    view: ['product:read', 'customer:read', 'supplier:read'],
    create: ['product:create', 'customer:create', 'supplier:create'],
    edit: ['product:update', 'customer:update', 'supplier:update', 'supplier:activate'],
  },
  lots: {
    view: ['product_lot:read', 'warehouse_location:read'],
    create: ['product_lot:create', 'warehouse_location:create'],
    edit: ['product_lot:update', 'warehouse_location:update'],
  },
  inventory: {
    view: ['inventory:read', 'stock_movement:read'],
  },
  adjustments: {
    view: ['stock_adjustment:read'],
    create: ['stock_adjustment:create'],
    edit: ['stock_adjustment:update'],
    approve: ['stock_adjustment:approve', 'stock_adjustment:post'],
  },
  replenishments: {
    view: ['replenishment_request:read'],
    create: ['replenishment_request:create'],
    edit: ['replenishment_request:update'],
    approve: ['replenishment_request:approve'],
  },
  purchase_orders: {
    view: ['purchase_order:read', 'goods_receipt_inspection:read', 'putaway_task:read', 'external_reference:read'],
    create: ['purchase_order:create', 'goods_receipt_inspection:create', 'putaway_task:create', 'external_reference:create'],
    edit: ['purchase_order:update', 'goods_receipt_inspection:update', 'goods_receipt_inspection:post', 'putaway_task:confirm'],
  },
  issue_requests: {
    view: ['sales_order:read', 'issue_request:read', 'outbound_delivery:read', 'picking_task:read', 'goods_issue:read', 'fulfilment_option:read', 'delivery_confirmation:read', 'payment_confirmation:read'],
    create: ['sales_order:create', 'issue_request:create', 'outbound_delivery:create', 'picking_task:create', 'goods_issue:create'],
    edit: ['sales_order:update', 'issue_request:update', 'outbound_delivery:update', 'picking_task:confirm', 'goods_issue:post', 'fulfilment_option:select', 'delivery_confirmation:confirm', 'payment_confirmation:confirm'],
  },
  location_moves: {
    view: ['stock_relocation:read', 'stock_transfer:read'],
    create: ['stock_relocation:create', 'stock_transfer:create'],
    edit: ['stock_relocation:confirm', 'stock_transfer:update', 'stock_transfer:dispatch', 'stock_transfer:receive'],
    approve: ['stock_transfer:approve', 'stock_transfer:approve_variance'],
  },
  supplier_returns: {
    view: ['supplier_return:read'],
    create: ['supplier_return:create'],
    edit: ['supplier_return:update', 'supplier_return:dispatch', 'supplier_return:record_agreement', 'supplier_return:close'],
  },
  customer_returns: {
    view: ['customer_return:read'],
    create: ['customer_return:create'],
    edit: ['customer_return:inspect', 'customer_return:post', 'customer_return:accept'],
    approve: ['customer_return:approve_exception'],
  },
  defective_goods: {
    view: ['defect:read'],
    create: ['defect:create'],
    edit: ['defect:execute'],
    approve: ['defect:approve'],
  },
  stocktakes: {
    view: ['stocktake:read'],
    create: ['stocktake:create'],
    edit: ['stocktake:update', 'stocktake:reconcile', 'stocktake:export'],
  },
  reports: {
    view: ['report:read'],
  },
  access_control: {
    view: ['user:read', 'access_control:read'],
    create: ['user:create', 'access_control:create'],
    edit: ['user:update', 'access_control:update'],
  },
};

/**
 * Chuyển danh sách permissions từ backend thành ma trận actions cho UI
 */
function convertBackendPermissionsToActions(permissionCodes: string[]): Record<string, Partial<Record<PermissionAction, boolean>>> {
  const permSet = new Set(permissionCodes);
  const actions: Record<string, Partial<Record<PermissionAction, boolean>>> = {};

  ADMIN_MODULE_SPECS.forEach((mod) => {
    actions[mod.moduleId] = {};
    const moduleMappings = MODULE_ACTION_TO_BACKEND_PERMS[mod.moduleId] || {};

    mod.supportedActions.forEach((act) => {
      const neededPerms = moduleMappings[act] || [];
      // Nếu có ít nhất 1 quyền thuộc nhóm action này trong DB thì tick
      actions[mod.moduleId][act] = neededPerms.length > 0 && neededPerms.some((code) => permSet.has(code));
    });
  });

  return actions;
}

/**
 * Chuyển ma trận actions trên UI thành danh sách permission code gửi lên Backend
 */
function convertActionsToBackendPermissions(actions: Record<string, Partial<Record<PermissionAction, boolean>>>): string[] {
  const result = new Set<string>();

  Object.entries(actions).forEach(([moduleId, actMap]) => {
    const moduleMappings = MODULE_ACTION_TO_BACKEND_PERMS[moduleId] || {};
    Object.entries(actMap || {}).forEach(([act, isChecked]) => {
      if (isChecked) {
        const codes = moduleMappings[act as PermissionAction] || [];
        codes.forEach((code) => result.add(code));
      }
    });
  });

  return Array.from(result);
}

export const RolePermissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeRoleKey, setActiveRoleKey] = useState<StaffRole>('admin');

  const { data: rolesResponse } = useGetRolesQuery();
  const [updatePermissionsMutation] = useUpdateRolePermissionsMutation();

  // Load role matrices
  const [roleMatrices, setRoleMatrices] = useState<Record<StaffRole, RolePermissionMatrix>>(() =>
    getStoredRoleMatrices(),
  );

  const [savedMatrices, setSavedMatrices] = useState<Record<StaffRole, RolePermissionMatrix>>(() =>
    getStoredRoleMatrices(),
  );

  // Khi có dữ liệu roles từ backend, đồng bộ ma trận thực tế từ DB vào state
  useEffect(() => {
    if (!rolesResponse?.data) return;

    setRoleMatrices((prev) => {
      const next = { ...prev };
      rolesResponse.data.forEach((r) => {
        const rKey = r.roleKey as StaffRole;
        if (next[rKey]) {
          next[rKey] = {
            ...next[rKey],
            actions: convertBackendPermissionsToActions(r.permissions || []),
          };
        }
      });
      return next;
    });

    setSavedMatrices((prev) => {
      const next = { ...prev };
      rolesResponse.data.forEach((r) => {
        const rKey = r.roleKey as StaffRole;
        if (next[rKey]) {
          next[rKey] = {
            ...next[rKey],
            actions: convertBackendPermissionsToActions(r.permissions || []),
          };
        }
      });
      return next;
    });
  }, [rolesResponse]);

  // Compute number of accounts assigned to each role from backend roles response
  const roleAccountCounts = useMemo(() => {
    const counts: Record<StaffRole, number> = {
      admin: 0,
      owner: 0,
      sales: 0,
      warehouse: 0,
      accountant: 0,
    };
    (rolesResponse?.data || []).forEach((r) => {
      if (counts[r.roleKey] !== undefined) {
        counts[r.roleKey] = r.userCount;
      }
    });
    return counts;
  }, [rolesResponse]);

  const currentRoleMatrix = roleMatrices[activeRoleKey];

  // Check if current role has unsaved changes
  const isDirty = useMemo(() => {
    return JSON.stringify(roleMatrices[activeRoleKey]?.actions) !== JSON.stringify(savedMatrices[activeRoleKey]?.actions);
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
    const currentActions = currentRoleMatrix.actions || {};
    const permissionCodes = convertActionsToBackendPermissions(currentActions);

    updatePermissionsMutation({
      roleCode: activeRoleKey.toUpperCase(),
      permissionCodes,
    })
      .unwrap()
      .then(() => {
        setSavedMatrices((prev) => ({
          ...prev,
          [activeRoleKey]: {
            ...prev[activeRoleKey],
            actions: currentRoleMatrix.actions,
          },
        }));
        message.success(
          `Đã lưu cấu hình ma trận phân quyền cho vai trò ${currentRoleMatrix.roleName} vào cơ sở dữ liệu!`,
        );
      })
      .catch((err) => {
        message.error(err?.data?.message || 'Có lỗi xảy ra khi lưu phân quyền');
      });
  };

  const roleColumns: ColumnsType<ModulePermissionSpec> = [
    {
      key: 'moduleName',
      title: 'Module Nghiệp Vụ',
      dataIndex: 'moduleName',
      width: 240,
      render: (name: string) => <span className="font-semibold text-text-main">{name}</span>,
    },
    ...(['view', 'create', 'edit', 'approve'] as PermissionAction[]).map((action) => ({
      key: action,
      title: (
        <div className="flex flex-col items-center gap-1">
          <span className="font-bold text-text-main">
            {action === 'view' ? 'Xem' : action === 'create' ? 'Tạo' : action === 'edit' ? 'Sửa' : 'Duyệt'}
          </span>
          <Button
            variant="link"
            size="sm"
            onClick={() => handleToggleAllColumn(action)}
            className="h-auto! min-h-0! p-0! text-[10px] text-brand hover:underline"
          >
            Chọn tất cả
          </Button>
        </div>
      ),
      align: 'center' as const,
      width: 110,
      render: (_: unknown, mod: ModulePermissionSpec) => {
        const isSupported = mod.supportedActions.includes(action);
        if (!isSupported) {
          return <span className="text-text-muted">—</span>;
        }

        const isChecked = Boolean(currentRoleMatrix.actions[mod.moduleId]?.[action]);

        return (
          <Checkbox
            checked={isChecked}
            onChange={() => handleToggleAction(mod.moduleId, action)}
            aria-label={`${mod.moduleName} - ${action}`}
          />
        );
      },
    })),
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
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
              <Table<ModulePermissionSpec>
                rowKey="moduleId"
                columns={roleColumns}
                dataSource={ADMIN_MODULE_SPECS}
                pagination={false}
                scroll={{ x: 700 }}
              />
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
