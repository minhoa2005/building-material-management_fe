import React from 'react';
import { EditOutlined, MailOutlined, PhoneOutlined } from '@ant-design/icons';
import { Button, Card } from '@shared/ui';
import type { SupplierDetailItem } from '@features/suppliers/api/suppliersApi';
import { SupplierCopyButton } from './SupplierCopyButton';
import { formatDateTimeVi } from '@shared/lib/format';

export interface SupplierProfileSidebarProps {
  supplier: SupplierDetailItem;
  canUpdate: boolean;
  onEditClick: () => void;
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  return formatDateTimeVi(value);
}

/**
 * Right-hand 4-column sidebar holding persistent contact/legal profile, notes, and timestamps.
 */
export const SupplierProfileSidebar: React.FC<SupplierProfileSidebarProps> = ({
  supplier,
  canUpdate,
  onEditClick,
}) => {
  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text-main">Thông tin liên hệ &amp; Pháp lý</h2>
          {canUpdate ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<EditOutlined />}
              onClick={onEditClick}
            >
              Sửa
            </Button>
          ) : null}
        </div>

        <dl className="mt-4 divide-y divide-border-divider text-sm">
          <div className="flex items-center justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0">
              <dt className="text-xs text-text-secondary">Mã nhà cung cấp</dt>
              <dd className="mt-1 font-mono font-semibold text-text-main">{supplier.code}</dd>
            </div>
            <SupplierCopyButton value={supplier.code} label="mã nhà cung cấp" />
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <dt className="text-xs text-text-secondary">Mã số thuế</dt>
              <dd className="mt-1 font-mono font-medium text-text-main">
                {supplier.taxCode || <span className="font-sans text-text-secondary">—</span>}
              </dd>
            </div>
            {supplier.taxCode ? (
              <SupplierCopyButton value={supplier.taxCode} label="mã số thuế" />
            ) : null}
          </div>

          <div className="py-3">
            <dt className="text-xs text-text-secondary">Người liên hệ</dt>
            <dd className="mt-1 font-medium text-text-main">
              {supplier.contactName || <span className="font-normal text-text-secondary">—</span>}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <dt className="text-xs text-text-secondary">Số điện thoại</dt>
              <dd className="mt-1">
                {supplier.phone ? (
                  <span className="inline-flex items-center gap-2 font-mono font-medium text-text-main">
                    <PhoneOutlined aria-hidden="true" className="text-xs text-text-secondary" />
                    <span>{supplier.phone}</span>
                  </span>
                ) : (
                  <span className="text-text-secondary">—</span>
                )}
              </dd>
            </div>
            {supplier.phone ? (
              <SupplierCopyButton value={supplier.phone} label="số điện thoại" />
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <dt className="text-xs text-text-secondary">Email liên hệ</dt>
              <dd className="mt-1">
                {supplier.email ? (
                  <span className="inline-flex items-center gap-2 break-all font-medium text-text-main">
                    <MailOutlined aria-hidden="true" className="shrink-0 text-xs text-text-secondary" />
                    <span>{supplier.email}</span>
                  </span>
                ) : (
                  <span className="text-text-secondary">—</span>
                )}
              </dd>
            </div>
            {supplier.email ? <SupplierCopyButton value={supplier.email} label="email" /> : null}
          </div>

          <div className="pt-3">
            <dt className="text-xs text-text-secondary">Địa chỉ trụ sở / kho</dt>
            <dd className="mt-1 whitespace-pre-line text-text-main">
              {supplier.address || <span className="text-text-secondary">—</span>}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text-main">Ghi chú hợp tác</h2>
          {canUpdate ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<EditOutlined />}
              onClick={onEditClick}
            >
              Sửa
            </Button>
          ) : null}
        </div>

        <div className="mt-4">
          {supplier.notes ? (
            <div className="rounded-md border border-border-divider bg-bg-app p-4 text-sm leading-relaxed whitespace-pre-wrap text-text-main">
              {supplier.notes}
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-border-divider bg-bg-app p-4 text-sm text-text-secondary">
              Chưa có ghi chú cho nhà cung cấp này.
            </p>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border-divider pt-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-text-secondary">Ngày tạo hồ sơ</dt>
            <dd className="mt-1 text-sm text-text-main tabular-nums">
              {formatDateTime(supplier.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Cập nhật gần nhất</dt>
            <dd className="mt-1 text-sm text-text-main tabular-nums">
              {formatDateTime(supplier.updatedAt)}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
};
