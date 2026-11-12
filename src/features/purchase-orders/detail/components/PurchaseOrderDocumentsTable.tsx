import React from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOutlined } from '@ant-design/icons';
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

const documentKinds = {
  INSPECTION: 'Biên bản kiểm', GR_PURCHASE: 'Phiếu nhập mua', CUSTODY_RECEIPT: 'Phiếu tạm giữ', PUTAWAY: 'Lệnh cất hàng',
};

export function getDocumentStatusTag(kind: ReceivingSummaryDocument['kind'], status: string) {
  const statuses: Record<string, string> = {
    DRAFT: kind === 'CUSTODY_RECEIPT' ? 'Chờ đưa vào khu' : 'Bản nháp',
    POSTED: kind === 'CUSTODY_RECEIPT' ? 'Đang tạm giữ' : 'Đã nhập kho',
    OPEN: 'Chờ cất', PARTIAL: 'Đã cất một phần', CLOSED: 'Đã đóng',
    CONFIRMED: kind === 'INSPECTION' ? 'Đã chốt kiểm' : 'Đã cất xong',
    CANCELLED: 'Đã hủy', REVERSED: 'Đã đảo sổ',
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
    else if (kind === 'PUTAWAY') navigate(`/putaway-tasks/${encoded}`);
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
      render: (kind: ReceivingSummaryDocument['kind']) => <Tag>{documentKinds[kind]}</Tag>,
    },
    {
      title: 'Mã chứng từ',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (docNo: string, record) => (
        <button
          type="button"
          onClick={() => open(record)}
          className="font-mono font-semibold text-slate-900 hover:text-brand hover:underline cursor-pointer text-left"
        >
          {docNo}
        </button>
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
      render: (_, record) => <Button size="small" leftIcon={<EyeOutlined />} onClick={() => open(record)}>Chi tiết</Button>,
    },
  ];

  return (
    <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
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
