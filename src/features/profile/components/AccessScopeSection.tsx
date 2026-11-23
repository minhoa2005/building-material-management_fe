import { HomeOutlined, InfoCircleOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useMemo } from 'react';
import { Alert, Card, EmptyState, Tag } from '@shared/ui';
import { PERMISSION_GROUP_NAMES } from '@shared/lib/permissionGroups';
import { groupPermissions, permissionActionLabel } from '../lib/profileFormat';
import type { MyAccount } from '../types';

/** Read-only view of what the account may do and where: role, assigned warehouses, effective permissions. */
export function AccessScopeSection({ account }: { account: MyAccount }) {
  const groups = useMemo(() => groupPermissions(account.permissions), [account.permissions]);

  return (
    <div className="space-y-6">
      <Alert
        type="info"
        showIcon
        icon={<InfoCircleOutlined aria-hidden="true" />}
        message="Vai trò, kho phân công và quyền do quản trị viên cấp. Liên hệ quản trị viên nếu cần thay đổi."
      />

      <Card title={<span className="text-(length:--font-size-lg) font-semibold">Vai trò</span>}>
        <div className="flex flex-wrap items-center gap-2">
          <Tag color="purple" icon={<SafetyCertificateOutlined aria-hidden="true" />}>{account.roleName}</Tag>
          <span className="font-mono text-(length:--font-size-sm) text-text-secondary">{account.roleCode}</span>
        </div>
      </Card>

      <Card title={<span className="text-(length:--font-size-lg) font-semibold">Kho được phân công <span className="tabular-nums text-text-secondary">({account.warehouses.length})</span></span>}>
        {account.warehouses.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Kho được phân công">
            {account.warehouses.map((warehouse) => (
              <li key={warehouse.id} className="flex items-start gap-2 rounded-md border border-border-divider p-4">
                <HomeOutlined aria-hidden="true" className="mt-1 text-text-brand" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-text-main">{warehouse.name}</p>
                  <p className="font-mono text-(length:--font-size-sm) text-text-secondary">{warehouse.code}</p>
                  {!warehouse.isActive && <Tag className="mt-1">Ngừng hoạt động</Tag>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState variant="simple" description="Chưa được phân công kho. Các thao tác theo kho sẽ không khả dụng cho đến khi quản trị viên phân công." />
        )}
      </Card>

      <Card title={<span className="text-(length:--font-size-lg) font-semibold">Quyền hiệu lực <span className="tabular-nums text-text-secondary">({account.permissions.length})</span></span>}>
        {groups.length ? (
          <dl className="divide-y divide-border-divider">
            {groups.map(([module, actions]) => (
              <div key={module} className="grid gap-2 py-3 first:pt-0 last:pb-0 md:grid-cols-3 md:gap-4">
                <dt className="font-medium text-text-main">{PERMISSION_GROUP_NAMES[module] ?? module}</dt>
                <dd className="flex flex-wrap gap-2 md:col-span-2">
                  {actions.map((action) => <Tag key={action}>{permissionActionLabel(action)}</Tag>)}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <EmptyState variant="simple" description="Vai trò chưa có quyền nào. Liên hệ quản trị viên để được cấp quyền." />
        )}
      </Card>
    </div>
  );
}
