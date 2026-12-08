import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DownOutlined, EyeOutlined, UpOutlined } from '@ant-design/icons';
import { Button, Card, Table, TableSkeleton, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useIsMobile } from '@shared/hooks';
import { formatQuantity } from '@shared/lib/format';
import { useUnitName } from '@shared/lib/useUnitName';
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
  INSPECTION: 'Phiếu nhập kho', GR_PURCHASE: 'Phiếu nhập mua', CUSTODY_RECEIPT: 'Phiếu tạm giữ',
};

export function getDocumentStatusTag(kind: ReceivingSummaryDocument['kind'], status: string) {
  const statuses: Record<string, string> = {
    DRAFT: kind === 'CUSTODY_RECEIPT' ? 'Chờ cất giữ' : 'Bản nháp',
    POSTED: kind === 'CUSTODY_RECEIPT' ? 'Đang tạm giữ' : 'Đã nhập kho',
    CLOSED: 'Đã đóng',
    CONFIRMED: 'Đã chốt',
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
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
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
        {isMobile ? (
          isLoading ? (
            <TableSkeleton rows={3} columns={2} ariaLabel="Đang tải phiếu liên quan" />
          ) : documents.length === 0 ? (
            <div className="py-6 text-center text-sm text-text-secondary">
              Chưa có phiếu nhập kho nào cho đơn mua này.
            </div>
          ) : (
            <div className="space-y-3">
              {documents.map((record) => {
                const isExpanded = Boolean(expandedIds[record.id]);
                const lineCount = record.lines?.length || 0;
                return (
                  <article
                    key={record.id}
                    className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <Button
                          type="link"
                          onClick={() => open(record)}
                          className="!p-0 !h-auto text-(length:--font-size-md) font-semibold text-brand hover:underline cursor-pointer text-left break-all"
                        >
                          {record.documentNo}
                        </Button>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Tag className="m-0 text-(length:--font-size-sm) text-text-main!">
                            {documentKinds[record.kind]}
                          </Tag>
                          {getDocumentStatusTag(record.kind, record.workflowStatus)}
                        </div>
                      </div>
                      <Button size="small" leftIcon={<EyeOutlined />} onClick={() => open(record)}>
                        Xem
                      </Button>
                    </div>

                    <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                      Thời điểm:{' '}
                      <span className="text-text-main">
                        {formatDateTime(record.occurredAt || record.createdAt)}
                      </span>
                    </div>

                    {lineCount > 0 && (
                      <div className="border-t border-border-divider pt-2 space-y-2">
                        <Button
                          variant="ghost"
                          size="small"
                          leftIcon={isExpanded ? <UpOutlined /> : <DownOutlined />}
                          onClick={() =>
                            setExpandedIds((prev) => ({ ...prev, [record.id]: !prev[record.id] }))
                          }
                          className="px-0 text-(length:--font-size-sm) font-medium text-brand"
                        >
                          {isExpanded ? 'Ẩn chi tiết dòng' : `Chi tiết các dòng (${lineCount})`}
                        </Button>
                        {isExpanded && (
                          <div className="space-y-2 rounded-md bg-bg-app p-2.5 border border-border-divider">
                            {record.lines.map((line, idx) => {
                              const snapshot = line.poLineId ? productSnapshotMap.get(line.poLineId) : null;
                              const note = typeof snapshot?.note === 'string' ? snapshot.note.trim() : '';
                              const unit = unitName(snapshot?.baseUnitSnapshot as string | undefined);
                              return (
                                <div
                                  key={idx}
                                  className="rounded-sm bg-bg-card p-2.5 border border-border-divider space-y-1.5"
                                >
                                  <ProductSpecificationCell
                                    sku={snapshot?.productSkuSnapshot ?? snapshot?.productSpec?.sku}
                                    name={snapshot?.productNameSnapshot ?? snapshot?.productSpec?.name}
                                    productSpec={snapshot?.productSpec}
                                    packagingSnapshot={snapshot?.packagingSnapshot}
                                    baseUnit={unit || undefined}
                                    note={note || null}
                                    fallbackText={line.poLineId ? `Dòng: ${line.poLineId}` : 'Hàng ngoài đơn'}
                                    compact
                                  />
                                  <div className="flex justify-between text-(length:--font-size-sm) tabular-nums">
                                    <span className="text-text-secondary">Số lượng nhận</span>
                                    <span className="font-semibold text-text-main">
                                      {unit ? `${line.qtyBase} ${unit}` : formatQuantity(line.qtyBase)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <Table<ReceivingSummaryDocument>
            columns={columns}
            dataSource={documents}
            rowKey="id"
            pagination={false}
            scroll={{ x: 'max-content' }}
            loading={isLoading}
            locale={{
              emptyText: (
                <div className="py-6 text-center text-sm text-text-secondary">
                  Chưa có phiếu nhập kho nào cho đơn mua này.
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
                      const unit = unitName(snapshot?.baseUnitSnapshot as string | undefined);
                      return (
                        <ProductSpecificationCell
                          sku={snapshot?.productSkuSnapshot ?? snapshot?.productSpec?.sku}
                          name={snapshot?.productNameSnapshot ?? snapshot?.productSpec?.name}
                          productSpec={snapshot?.productSpec}
                          packagingSnapshot={snapshot?.packagingSnapshot}
                          baseUnit={unit || undefined}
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
                      return <span className="text-text-secondary text-(length:--font-size-sm)">{unitName(snapshot?.baseUnitSnapshot as string | undefined) || '—'}</span>;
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
                      const unit = unitName(snapshot?.baseUnitSnapshot as string | undefined);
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
                      scroll={{ x: 'max-content' }}
                      size="small"
                    />
                  </div>
                );
              },
              rowExpandable: (record) => (record.lines?.length || 0) > 0,
            }}
          />
        )}
      </div>
    </Card>
  );
};
