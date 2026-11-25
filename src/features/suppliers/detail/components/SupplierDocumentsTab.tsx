import React from 'react';
import { Link } from 'react-router-dom';
import { LockOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, Table, Tabs, Tag, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type {
  SupplierDocumentItem,
  SupplierDocumentKind,
} from '@features/suppliers/api/suppliersApi';
import { SUPPLIER_DOCUMENT_STATUS_META } from '@features/suppliers/constants';
import { formatDayVi } from '@shared/lib/format';

export interface SupplierDocumentsTabProps {
  docKind: SupplierDocumentKind;
  onDocKindChange: (kind: SupplierDocumentKind) => void;
  documents: SupplierDocumentItem[];
  documentsTotal: number;
  docsPage: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  hasError: boolean;
  onRetry: () => void;
  permissions: {
    PO: boolean;
    GR_PURCHASE: boolean;
    SUPPLIER_RETURN: boolean;
  };
  warehouseNameById: Map<string, string>;
}

const DOCUMENT_KIND_OPTIONS: Array<{
  key: SupplierDocumentKind;
  label: string;
}> = [
  { key: 'PO', label: 'Đơn mua hàng' },
  { key: 'GR_PURCHASE', label: 'Phiếu nhập kho' },
  { key: 'SUPPLIER_RETURN', label: 'Trả hàng NCC' },
];

function getDocumentRoute(kind: string, id: string): string | null {
  switch (kind) {
    case 'PO':
      return `/purchase-orders/${id}`;
    case 'GR_PURCHASE':
      return `/receipts/${id}`;
    case 'SUPPLIER_RETURN':
      return `/supplier-returns/${id}`;
    default:
      return null;
  }
}

/**
 * Operational documents table with segmented kind switcher and permission-aware guards.
 */
export const SupplierDocumentsTab: React.FC<SupplierDocumentsTabProps> = ({
  docKind,
  onDocKindChange,
  documents,
  documentsTotal,
  docsPage,
  onPageChange,
  isLoading,
  isFetching,
  hasError,
  onRetry,
  permissions,
  warehouseNameById,
}) => {
  const canReadSelectedKind = permissions[docKind];

  const columns: ColumnsType<SupplierDocumentItem> = [
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 200,
      render: (no: string, record) => {
        const route = getDocumentRoute(record.documentKind || docKind, record.id);
        return route ? (
          <Link to={route} className="text-(length:--font-size-md) font-semibold text-brand hover:underline">
            {no}
          </Link>
        ) : (
          <span className="text-(length:--font-size-md) font-semibold text-text-main">{no}</span>
        );
      },
    },
    {
      title: 'Kho',
      key: 'warehouse',
      width: 220,
      render: (_, d) => {
        const warehouseId = d.header?.warehouseId;
        if (!warehouseId) return <span className="text-(length:--font-size-md) text-text-secondary">—</span>;
        return (
          <span className="text-(length:--font-size-md) text-text-main">
            {warehouseNameById.get(warehouseId) || warehouseId}
          </span>
        );
      },
    },
    {
      title: 'Ngày lập',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      align: 'right',
      render: (dt: string) => (
        <span className="text-(length:--font-size-md) text-text-main tabular-nums">
          {dt ? formatDayVi(dt) : '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
      width: 160,
      render: (st: string) => {
        const meta = SUPPLIER_DOCUMENT_STATUS_META[st];
        return <Tag color={meta?.color} className="text-(length:--font-size-sm) text-text-main!">{meta?.label || st || '—'}</Tag>;
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          className="portal-segmented-tabs"
          activeKey={docKind}
          onChange={(key) => onDocKindChange(key as SupplierDocumentKind)}
          items={DOCUMENT_KIND_OPTIONS.map((opt) => {
            const allowed = permissions[opt.key];
            const labelContent = (
              <span className="inline-flex items-center gap-2">
                {!allowed ? <LockOutlined aria-hidden="true" className="text-xs" /> : null}
                <span>{opt.label}</span>
              </span>
            );
            return {
              key: opt.key,
              disabled: !allowed,
              label: allowed ? (
                labelContent
              ) : (
                <Tooltip title="Bạn không có quyền xem loại phiếu này">{labelContent}</Tooltip>
              ),
            };
          })}
        />

        <span className="text-xs text-text-secondary">
          Tóm tắt chứng từ trong phạm vi quyền hiện tại
        </span>
      </div>

      {canReadSelectedKind && hasError ? (
        <Alert
          type="error"
          showIcon
          title="Không thể tải danh sách phiếu liên quan"
          action={
            <Button size="sm" leftIcon={<ReloadOutlined />} onClick={onRetry}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      <Table
        columns={columns}
        dataSource={canReadSelectedKind ? documents : []}
        rowKey="id"
        loading={canReadSelectedKind && (isLoading || isFetching)}
        pagination={{
          current: docsPage,
          pageSize: 10,
          total: canReadSelectedKind ? documentsTotal : 0,
          onChange: onPageChange,
          showTotal: (tot) => `Tổng cộng ${tot} phiếu`,
        }}
        locale={{
          emptyText: (
            <EmptyState
              variant="simple"
              description={
                canReadSelectedKind
                  ? 'Không có phiếu nào thuộc loại này trong phạm vi kho được phép.'
                  : 'Bạn không có quyền xem loại phiếu này.'
              }
            />
          ),
        }}
      />
    </div>
  );
};
