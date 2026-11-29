import React from 'react';
import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, Table, Tag, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type {
  SupplierCooperationStatus,
  SupplierHistoryEvent,
} from '@features/suppliers/api/suppliersApi';
import {
  SUPPLIER_FIELD_LABELS,
  SUPPLIER_HISTORY_ACTION_META,
  SUPPLIER_STATUS_META,
} from '@features/suppliers/constants';
import { formatDateTimeVi } from '@shared/lib/format';

export interface SupplierHistoryTabProps {
  events: SupplierHistoryEvent[];
  total: number;
  page: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  hasError: boolean;
  onRetry: () => void;
}

function formatChangeValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Trống';
  if (field === 'status' && typeof value === 'string' && value in SUPPLIER_STATUS_META) {
    return SUPPLIER_STATUS_META[value as SupplierCooperationStatus].label;
  }
  return String(value);
}

function renderActor(event: SupplierHistoryEvent): React.ReactNode {
  if (event.actor?.fullName) {
    return <span className="text-(length:--font-size-md) font-medium text-text-main">{event.actor.fullName}</span>;
  }
  if (event.actorSnapshot?.username) {
    return <span className="text-(length:--font-size-md) font-medium text-text-main">{event.actorSnapshot.username}</span>;
  }
  if (event.actorId) {
    const shortId = event.actorId.length > 10 ? `...${event.actorId.slice(-8)}` : event.actorId;
    return (
      <Tooltip title={`Mã tài khoản: ${event.actorId}`}>
        <span className="text-(length:--font-size-sm) text-text-secondary">TK {shortId}</span>
      </Tooltip>
    );
  }
  return <span className="text-(length:--font-size-md) text-text-secondary">Hệ thống</span>;
}

function renderHistoryDetails(event: SupplierHistoryEvent): React.ReactNode {
  const reasonText =
    event.reason?.trim() ||
    (typeof event.details?.reason === 'string' ? event.details.reason.trim() : '');

  const changes = Array.isArray(event.changes) ? event.changes : [];

  const fallbackEntries =
    !reasonText && changes.length === 0 && event.details
      ? Object.entries(event.details).filter(
          ([k, v]) => k !== 'reason' && v !== null && v !== undefined && v !== '',
        )
      : [];

  if (!reasonText && changes.length === 0 && fallbackEntries.length === 0) {
    return <span className="text-sm text-text-secondary">—</span>;
  }

  return (
    <div className="space-y-1 text-sm whitespace-normal">
      {reasonText ? (
        <div className="font-medium text-text-main">{`Lý do: ${reasonText}`}</div>
      ) : null}

      {changes.map((change, idx) => {
        const label = SUPPLIER_FIELD_LABELS[change.field] || change.field;
        const beforeVal = formatChangeValue(change.field, change.before);
        const afterVal = formatChangeValue(change.field, change.after);
        return (
          <div key={`${change.field}-${idx}`} className="text-text-secondary">
            {`${label}: ${beforeVal} → ${afterVal}`}
          </div>
        );
      })}

      {fallbackEntries.map(([key, val]) => (
        <div key={key} className="text-text-secondary">
          {`${SUPPLIER_FIELD_LABELS[key] || key}: ${typeof val === 'string' ? val : JSON.stringify(val)}`}
        </div>
      ))}
    </div>
  );
}

/**
 * Audit trail table for supplier profile updates and cooperation status changes.
 */
export const SupplierHistoryTab: React.FC<SupplierHistoryTabProps> = ({
  events,
  total,
  page,
  onPageChange,
  isLoading,
  isFetching,
  hasError,
  onRetry,
}) => {
  const columns: ColumnsType<SupplierHistoryEvent> = [
    {
      title: 'Thời điểm',
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 170,
      render: (d: string) => (
        <span className="text-(length:--font-size-md) text-text-main tabular-nums">
          {d ? formatDateTimeVi(d) : '—'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 170,
      render: (action: string) => {
        const meta = SUPPLIER_HISTORY_ACTION_META[action];
        return <Tag color={meta?.color || 'blue'} className="text-(length:--font-size-sm) text-text-main!">{meta?.label || action}</Tag>;
      },
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 160,
      render: (_, event) => renderActor(event),
    },
    {
      title: 'Nội dung thay đổi',
      key: 'details',
      render: (_, event) => renderHistoryDetails(event),
    },
  ];

  return (
    <div className="space-y-4">
      {hasError ? (
        <Alert
          type="error"
          showIcon
          title="Không thể tải lịch sử thay đổi"
          action={
            <Button size="sm" leftIcon={<ReloadOutlined />} onClick={onRetry}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      <Table
        columns={columns}
        dataSource={events}
        rowKey="id"
        loading={isLoading || isFetching}
        pagination={{
          current: page,
          pageSize: 10,
          total,
          onChange: onPageChange,
          showTotal: (tot) => `Tổng cộng ${tot} sự kiện`,
        }}
        locale={{
          emptyText: <EmptyState variant="simple" description="Chưa có lịch sử thay đổi nào." />,
        }}
      />
    </div>
  );
};
