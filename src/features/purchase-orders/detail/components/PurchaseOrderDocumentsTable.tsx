import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOutlined } from '@ant-design/icons';
import { Button, Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatQuantity } from '@shared/lib/format';
import { ProductSpecificationCell } from '@shared/components';
import type {
  ReceivingSummaryDocument,
  ReceivingSummaryQuantity,
} from '@shared/types/purchase-orders/purchase-order.types';

export interface PurchaseOrderDocumentsTableProps {
  documents: ReceivingSummaryDocument[];
  quantities: ReceivingSummaryQuantity[];
  isLoading?: boolean;
  onSelectInspection?: (id: string) => void;
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

const documentKinds = {
  INSPECTION: 'Phiếu kiểm hàng', GR_PURCHASE: 'Phiếu nhập mua', CUSTODY_RECEIPT: 'Phiếu tạm giữ',
};

export function getDocumentStatusTag(kind: ReceivingSummaryDocument['kind'], status: string) {
  const statuses: Record<string, string> = {
    DRAFT: kind === 'CUSTODY_RECEIPT' ? 'Chờ cất giữ' : 'Bản nháp',
    POSTED: kind === 'CUSTODY_RECEIPT' ? 'Đang tạm giữ' : 'Đã nhập kho',
    CLOSED: 'Đã đóng',
    CONFIRMED: 'Đã chốt kiểm',
    CANCELLED: 'Đã hủy', REVERSED: 'Đã hoàn tác',
  };
  return <Tag color={status === 'CANCELLED' || status === 'REVERSED' ? 'error'
    : status === 'POSTED' || status === 'CONFIRMED' ? 'success' : 'default'}>{statuses[status] ?? '—'}</Tag>;
}

export const PurchaseOrderDocumentsTable: React.FC<PurchaseOrderDocumentsTableProps> = ({
  documents,
  quantities,
  isLoading,
  onSelectInspection,
}) => {
  const navigate = useNavigate();
  const open = ({ kind, id }: ReceivingSummaryDocument) => {
    const encoded = encodeURIComponent(id);
    if (kind === 'INSPECTION') {
      if (onSelectInspection) onSelectInspection(id);
      else navigate(`/inspections/${encoded}`);
    } else if (kind === 'CUSTODY_RECEIPT') navigate(`/custody-receipts/${encoded}`);
    else navigate(`/receipts/${encoded}?kind=PURCHASE`);
  };

  // Map poLineId to product snapshot
  const productSnapshotMap = React.useMemo(() => {
    const map = new Map<string, ReceivingSummaryQuantity['snapshot']>();
    for (const q of quantities) {
      if (q.lineId) {
        map.set(q.lineId, q.snapshot);
      }
    }
    return map;
  }, [quantities]);

  const columns: ColumnsType<ReceivingSummaryDocument> = [
    {
      title: 'Loại phiếu',
      dataIndex: 'kind',
      key: 'kind',
      width: 150,
      render: (kind: ReceivingSummaryDocument['kind']) => <Tag className="text-(length:--font-size-sm) text-text-main!">{documentKinds[kind]}</Tag>,
    },
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (docNo: string, record) => (
        <Button
          type="link"
          onClick={() => open(record)}
          className="p-0 h-auto text-(length:--font-size-md) font-semibold text-brand hover:underline cursor-pointer text-left"
        >
          {docNo}
        </Button>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
      render: (status: string, record) => getDocumentStatusTag(record.kind, status),
    },
    {
      title: 'Thời điểm',
      key: 'time',
      render: (_, record) => (
        <span className="text-(length:--font-size-sm) text-text-main">
          {formatDateTime(record.occurredAt || record.createdAt)}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'center',
      width: 140,
      render: (_, record) => <Button size="small" leftIcon={<EyeOutlined />} onClick={() => open(record)}>Xem</Button>,
    },
  ];

  return (
    <Card className="rounded-md border border-border-divider bg-white shadow-2xs">
      <div className="space-y-4">
        <Table<ReceivingSummaryDocument>
          columns={columns}
          dataSource={documents}
          rowKey="id"
          pagination={false}
          loading={isLoading}
          locale={{
            emptyText: (
              <div className="py-6 text-center text-sm text-text-secondary">
                Chưa có phiếu kiểm hoặc nhập kho nào cho đơn mua này.
              </div>
            ),
          }}
          expandable={{
            expandedRowRender: (record) => {
              const nestedColumns: ColumnsType<ReceivingSummaryDocument['lines'][number]> = [
                {
                  title: 'Tên hàng hoá',
                  key: 'product',
                  render: (_, line) => {
                    const snapshot = line.poLineId ? productSnapshotMap.get(line.poLineId) : null;
                    const note = typeof snapshot?.note === 'string' ? snapshot.note.trim() : '';
                    return (
                      <ProductSpecificationCell
                        sku={snapshot?.productSkuSnapshot ?? snapshot?.productSpec?.sku}
                        name={snapshot?.productNameSnapshot ?? snapshot?.productSpec?.name}
                        productSpec={snapshot?.productSpec}
                        packagingSnapshot={snapshot?.packagingSnapshot}
                        baseUnit={snapshot?.baseUnitSnapshot}
                        note={note || null}
                        fallbackText={line.poLineId ? `Dòng: ${line.poLineId}` : 'Hàng ngoài đơn'}
                        compact
                      />
                    );
                  },
                },
                {
                  title: 'Đơn vị',
                  key: 'uom',
                  width: 100,
                  render: (_, line) => {
                    const snapshot = line.poLineId ? productSnapshotMap.get(line.poLineId) : null;
                    return <span className="text-text-secondary text-(length:--font-size-sm)">{(snapshot?.baseUnitSnapshot as string) || '—'}</span>;
                  },
                },
                {
                  title: 'Số lượng nhận',
                  key: 'qtyBase',
                  width: 140,
                  align: 'right',
                  render: (_, line) => {
                    // The summary line carries no unit: the "Đơn vị" column shows it for order lines; a line without one
                    // (off-order) keeps the visible missing-unit marker instead of a bare number.
                    const snapshot = line.poLineId ? productSnapshotMap.get(line.poLineId) : null;
                    const unit = snapshot?.baseUnitSnapshot as string | undefined;
                    return (
                      <span className="font-semibold tabular-nums text-text-main text-(length:--font-size-md)">
                        {unit ? line.qtyBase : formatQuantity(line.qtyBase)}
                      </span>
                    );
                  },
                },
              ];

              return (
                <div className="bg-bg-app p-3 rounded-sm border border-border-divider">
                  <div className="text-(length:--font-size-sm) font-semibold text-text-main mb-2">
                    Chi tiết các dòng trong phiếu:
                  </div>
                  <Table
                    columns={nestedColumns}
                    dataSource={record.lines}
                    rowKey={(_, idx) => String(idx)}
                    pagination={false}
                    size="small"
                  />
                </div>
              );
            },
            rowExpandable: (record) => (record.lines?.length || 0) > 0,
          }}
        />
      </div>
    </Card>
  );
};
