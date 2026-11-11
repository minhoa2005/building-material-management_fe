import React from 'react';
import { Button, Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type {
  ReceivingSummaryDocument,
  ReceivingSummaryQuantity,
} from '../../api/purchaseOrdersApi';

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

export function getDocumentStatusTag(kind: 'INSPECTION' | 'GR_PURCHASE', status: string) {
  if (kind === 'INSPECTION') {
    switch (status) {
      case 'CONFIRMED':
        return <Tag color="green">Đã chốt kiểm</Tag>;
      case 'DRAFT':
        return <Tag color="blue">Bản nháp</Tag>;
      case 'CANCELLED':
        return <Tag color="red">Đã hủy</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  }

  // GR_PURCHASE
  switch (status) {
    case 'POSTED':
      return <Tag color="green">Đã nhập kho</Tag>;
    case 'DRAFT':
      return <Tag color="blue">Bản nháp</Tag>;
    case 'REVERSED':
      return <Tag color="orange">Đã đảo sổ</Tag>;
    case 'CANCELLED':
      return <Tag color="red">Đã hủy</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
}

export const PurchaseOrderDocumentsTable: React.FC<PurchaseOrderDocumentsTableProps> = ({
  documents,
  quantities,
  isLoading,
  onSelectInspection,
}) => {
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
      width: 140,
      render: (kind: 'INSPECTION' | 'GR_PURCHASE') =>
        kind === 'INSPECTION' ? (
          <Tag color="cyan">Phiếu kiểm hàng</Tag>
        ) : (
          <Tag color="green">Phiếu nhập kho</Tag>
        ),
    },
    {
      title: 'Mã chứng từ',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (docNo: string) => (
        <span className="font-mono font-semibold text-slate-900">
          {docNo}
        </span>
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
        <span className="text-xs text-slate-700">
          {formatDateTime(record.occurredAt || record.createdAt)}
        </span>
      ),
    },
    {
      title: 'Tổng số lượng',
      key: 'totalQty',
      align: 'right',
      render: (_, record) => {
        const total = (record.lines || []).reduce(
          (sum, line) => sum + (parseFloat(line.qtyBase) || 0),
          0
        );
        return (
          <span className="font-semibold tabular-nums text-slate-900">
            {total.toLocaleString('vi-VN')}
          </span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'center',
      width: 140,
      render: (_, record) => {
        if (record.kind === 'INSPECTION' && onSelectInspection) {
          return (
            <Button
              size="small"
              onClick={() => onSelectInspection(record.id)}
            >
              Mở đợt nhận
            </Button>
          );
        }
        return <span className="text-xs text-slate-400">—</span>;
      },
    },
  ];

  return (
    <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">
            Lịch sử phiếu kiểm / nhập kho ({documents.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Danh sách tất cả các phiếu kiểm đếm và phiếu nhập kho phát sinh theo đơn mua này.
          </p>
        </div>
      </div>

      <Table<ReceivingSummaryDocument>
        columns={columns}
        dataSource={documents}
        rowKey="id"
        pagination={false}
        loading={isLoading}
        locale={{
          emptyText: (
            <div className="py-6 text-center text-sm text-slate-500">
              Chưa có phiếu kiểm hoặc nhập kho nào được tạo cho PO này.
            </div>
          ),
        }}
        expandable={{
          expandedRowRender: (record) => (
            <div className="bg-slate-50 p-3 rounded border border-slate-200">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Chi tiết các dòng trong phiếu:
              </div>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1">Mặt hàng</th>
                    <th className="py-1">Đơn vị</th>
                    <th className="py-1 text-right">Số lượng nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {record.lines.map((line, idx) => {
                    const snapshot = line.poLineId
                      ? productSnapshotMap.get(line.poLineId)
                      : null;
                    const productName =
                      snapshot?.productNameSnapshot ||
                      (line.poLineId ? `Dòng PO: ${line.poLineId}` : 'Hàng ngoài PO');
                    const uom = (snapshot?.baseUnitSnapshot as string) || '—';

                    return (
                      <tr key={idx}>
                        <td className="py-1 font-medium text-slate-800">
                          {productName}
                        </td>
                        <td className="py-1 text-slate-600">{uom}</td>
                        <td className="py-1 text-right font-semibold tabular-nums text-slate-900">
                          {line.qtyBase}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ),
          rowExpandable: (record) => (record.lines?.length || 0) > 0,
        }}
      />
    </Card>
  );
};
