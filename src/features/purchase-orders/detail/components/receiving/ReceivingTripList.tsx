import React, { useState } from 'react';
import { Alert, Button, Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import {
  useReceivingTripsQuery,
  useReceivingContextQuery,
  type ReceivingDocument,
} from '../../../api/receivingApi';

interface ReceivingTripListProps {
  poId: string;
  poStatus: string;
  canCreate: boolean;
  onSelectTrip: (tripId: string) => void;
  onNewTrip: () => void;
}

export const ReceivingTripList: React.FC<ReceivingTripListProps> = ({
  poId,
  poStatus,
  canCreate,
  onSelectTrip,
  onNewTrip,
}) => {
  const [page, setPage] = useState(1);
  const tripsQuery = useReceivingTripsQuery({ poId, page });
  const contextQuery = useReceivingContextQuery(poId);

  const formatDateTime = (isoDate?: string): string => {
    if (!isoDate) return '—';
    try {
      return new Date(isoDate).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoDate;
    }
  };

  const columns: ColumnsType<ReceivingDocument> = [
    {
      title: 'Mã hồ sơ đợt nhận',
      dataIndex: 'documentNo',
      render: (docNo: string) => (
        <span className="font-mono font-semibold text-slate-900">{docNo}</span>
      ),
    },
    {
      title: 'Thời điểm đến',
      key: 'arrivedAt',
      render: (_, record) => (
        <span className="tabular-nums text-xs text-slate-700">
          {formatDateTime(record.header?.arrivedAt)}
        </span>
      ),
    },
    {
      title: 'Người giao hàng',
      key: 'deliverer',
      render: (_, record) => (
        <span className="text-xs font-medium text-slate-800">
          {record.header?.delivererName || '—'}
        </span>
      ),
    },
    {
      title: 'Số phiếu giao',
      key: 'deliveryReference',
      render: (_, record) => (
        <span className="font-mono text-xs text-slate-600">
          {record.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái kiểm đếm',
      dataIndex: 'workflowStatus',
      render: (status: string) => {
        const label =
          status === 'CONFIRMED'
            ? 'Đã chốt kiểm'
            : status === 'DRAFT'
            ? 'Bản nháp'
            : status === 'CANCELLED'
            ? 'Đã hủy'
            : status;
        return (
          <Tag
            color={
              status === 'CONFIRMED'
                ? 'green'
                : status === 'DRAFT'
                ? 'blue'
                : status === 'CANCELLED'
                ? 'red'
                : 'gold'
            }
          >
            {label}
          </Tag>
        );
      },
    },
    {
      title: 'Phiếu nhập kho',
      key: 'gr',
      render: (_, record) =>
        record.goodsReceiptId ? (
          <Tag color="cyan">Đã lập phiếu</Tag>
        ) : (
          <span className="text-xs text-slate-400">Chưa lập phiếu</span>
        ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => (
        <Button size="small" onClick={() => onSelectTrip(record._id)}>
          Mở đợt nhận
        </Button>
      ),
    },
  ];

  const ctx = contextQuery.data?.data;
  const items = tripsQuery.data?.data?.items ?? [];
  const total = tripsQuery.data?.data?.total ?? 0;

  return (
    <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs space-y-5">
      {/* Header and New Trip Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Các đợt nhận hàng thực tế</h2>
        </div>

        {canCreate && ['OPEN', 'PARTIAL'].includes(poStatus) && (
          <Button type="primary" onClick={onNewTrip}>
            Tiếp nhận đợt mới
          </Button>
        )}
      </div>

      {/* Headroom / Quota summary table */}
      {ctx?.quantities && ctx.quantities.length > 0 && (
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-3 py-2">Mặt hàng</th>
                <th className="px-3 py-2 text-right">Còn phải nhận</th>
                <th className="px-3 py-2 text-right">Đang giữ ở phiếu nháp</th>
                <th className="px-3 py-2 text-right">Hạn mức nhận còn lại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ctx.quantities.map((q) => {
                const line = ctx.lines.find((l) => l._id === q.lineId);
                return (
                  <tr key={q.lineId}>
                    <td className="px-3 py-2 font-medium text-slate-800">
                      {line?.productNameSnapshot ?? q.lineId}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-800">
                      {q.outstandingQtyBase ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                      {q.openDraftCommitmentQtyBase ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                      {q.acceptanceHeadroomQtyBase ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Trips Table */}
      {tripsQuery.error ? (
        <Alert
          type="error"
          showIcon
          message="Không thể tải danh sách các đợt nhận hàng"
          action={
            <Button size="small" onClick={() => tripsQuery.refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : tripsQuery.isLoading ? (
        <div className="py-8 text-center text-sm text-slate-500">Đang tải danh sách các đợt nhận...</div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
          <p className="text-slate-500 text-sm">
            Chưa có đợt nhận nào.
            <span className="sr-only">Chưa có đợt nhận.</span>
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            dataSource={items}
            rowKey="_id"
            pagination={false}
          />

          {/* Pagination controls */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <div>
              Tổng số đợt nhận: <strong>{total}</strong>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="small"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Trang trước
              </Button>
              <span className="px-2">Trang {page}</span>
              <Button
                size="small"
                disabled={page * 10 >= total}
                onClick={() => setPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};
