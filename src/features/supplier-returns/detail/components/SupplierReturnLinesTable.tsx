import React from 'react';
import { UnorderedListOutlined } from '@ant-design/icons';
import { Card, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierReturnItem, SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnLinesTableProps {
  order: SupplierReturnOrder;
}

export const SupplierReturnLinesTable: React.FC<SupplierReturnLinesTableProps> = ({ order }) => {
  const isApprovedOrCompleted =
    order.status === 'approved' || order.status === 'completed';
  const isCompleted = order.status === 'completed';

  const totalRequestedBoxes = order.items.reduce(
    (sum, i) => sum + (Number(i.requestedQty) || 0),
    0,
  );
  const totalApprovedBoxes = order.items.reduce(
    (sum, i) => sum + (Number(i.approvedQty ?? i.requestedQty) || 0),
    0,
  );
  const totalShippedBoxes = order.items.reduce(
    (sum, i) => sum + (Number(i.shippedQty ?? i.approvedQty ?? i.requestedQty) || 0),
    0,
  );
  const totalSqm = order.items.reduce(
    (sum, i) => sum + (Number(i.requestedQty) || 0) * (i.sqmPerBox || 1.44),
    0,
  );

  const columns: ColumnsType<SupplierReturnItem> = [
    {
      title: '#',
      key: 'idx',
      width: 45,
      align: 'center',
      render: (_, __, index) => <span className="text-text-muted text-xs">{index + 1}</span>,
    },
    {
      title: 'Sản Phẩm & Mã SKU',
      key: 'product',
      width: 250,
      render: (_, record) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-text-main text-xs">{record.productName}</div>
          <div className="text-[11px] text-text-secondary flex items-center gap-1.5 font-mono">
            <span className="text-brand font-bold">{record.productSku}</span>
            <span>•</span>
            <span>{record.sqmPerBox || 1.44} m²/hộp</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Lô Hàng & Phân Loại',
      key: 'lotNumber',
      width: 170,
      render: (_, record) => (
        <div className="space-y-0.5">
          <span className="font-mono text-xs font-bold text-text-main bg-bg-neutral px-1.5 py-0.5 rounded border border-border-divider block w-fit">
            {record.lotNumber}
          </span>
          {(record.colorTone || record.calibre) && (
            <span className="text-[10px] text-text-muted block">
              Tone: {record.colorTone || '—'} · Cỡ: {record.calibre || '—'}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Vị Trí Lấy Hàng',
      key: 'location',
      width: 150,
      render: (_, record) => (
        <span className="text-xs text-text-secondary font-medium">
          {record.locationName || 'Khu Hàng Lỗi K2'}
        </span>
      ),
    },
    {
      title: 'SL Yêu Cầu',
      key: 'requestedQty',
      width: 120,
      align: 'right',
      render: (_, record) => (
        <div className="text-right">
          <span className="font-mono text-xs font-bold text-text-main block">
            {record.requestedQty} hộp
          </span>
          <span className="text-[10px] text-text-muted block">
            ≈ {((record.requestedQty || 0) * (record.sqmPerBox || 1.44)).toFixed(2)} m²
          </span>
        </div>
      ),
    },
    ...(isApprovedOrCompleted
      ? [
          {
            title: 'SL Duyệt',
            key: 'approvedQty',
            width: 100,
            align: 'right' as const,
            render: (_: unknown, record: SupplierReturnItem) => {
              const approved = record.approvedQty ?? record.requestedQty;
              const isReduced = approved < record.requestedQty;
              return (
                <div className="text-right">
                  <span
                    className={`font-mono text-xs font-bold ${
                      isReduced ? 'text-status-warning' : 'text-status-success'
                    }`}
                  >
                    {approved} hộp
                  </span>
                  {isReduced && (
                    <span className="text-[9px] text-status-warning block">Giảm duyệt</span>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    ...(isCompleted
      ? [
          {
            title: 'SL Thực Xuất',
            key: 'shippedQty',
            width: 110,
            align: 'right' as const,
            render: (_: unknown, record: SupplierReturnItem) => (
              <span className="font-mono text-xs font-bold text-brand">
                {record.shippedQty ?? record.approvedQty ?? record.requestedQty} hộp
              </span>
            ),
          },
        ]
      : []),
    {
      title: 'Đơn Giá Nhập',
      key: 'unitPrice',
      width: 120,
      align: 'right',
      render: (_, record) => (
        <span className="font-mono text-xs text-text-main font-semibold">
          {formatCurrency(record.unitPrice)}
        </span>
      ),
    },
    {
      title: 'Thành Tiền',
      key: 'totalValue',
      width: 130,
      align: 'right',
      render: (_, record) => {
        const qty = isApprovedOrCompleted
          ? record.approvedQty ?? record.requestedQty
          : record.requestedQty;
        const lineTotal = Math.round(qty * (record.sqmPerBox || 1.44) * record.unitPrice);
        return (
          <span className="font-mono text-xs font-bold text-brand">
            {formatCurrency(lineTotal)}
          </span>
        );
      },
    },
    {
      title: 'Lý Do Dòng',
      key: 'reason',
      width: 160,
      render: (_, record) => (
        <span className="text-xs text-text-secondary line-clamp-2" title={record.reason}>
          {record.reason || '—'}
        </span>
      ),
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden rounded-xl shadow-2xs space-y-0">
      <div className="p-4 sm:p-5 border-b border-border-divider/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UnorderedListOutlined className="text-brand text-base" />
          <h2 className="text-base font-bold text-text-main m-0">
            Danh Sách Mặt Hàng Xuất Trả ({order.items.length} dòng)
          </h2>
        </div>
      </div>

      <Table<SupplierReturnItem>
        columns={columns}
        dataSource={order.items}
        rowKey="id"
        pagination={false}
        scroll={{ x: 1050 }}
        className="border-none"
      />

      {/* Aggregate Footer */}
      <div className="p-4 sm:p-5 bg-bg-neutral/40 border-t border-border-divider/60 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 text-text-secondary">
          <span>
            Tổng: <strong className="text-text-main font-bold">{order.items.length} dòng</strong>
          </span>
          <span>•</span>
          <span>
            Tổng SL yêu cầu:{' '}
            <strong className="text-text-main font-bold font-mono">
              {totalRequestedBoxes} hộp
            </strong>{' '}
            ({totalSqm.toFixed(2)} m²)
          </span>
          {isApprovedOrCompleted && (
            <>
              <span>•</span>
              <span>
                Tổng SL duyệt:{' '}
                <strong className="text-status-success font-bold font-mono">
                  {totalApprovedBoxes} hộp
                </strong>
              </span>
            </>
          )}
          {isCompleted && (
            <>
              <span>•</span>
              <span>
                Tổng thực xuất:{' '}
                <strong className="text-brand font-bold font-mono">
                  {totalShippedBoxes} hộp
                </strong>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-text-secondary font-semibold">Tổng giá trị hoàn trả:</span>
          <span className="font-mono text-base font-black text-brand">
            {formatCurrency(order.returnTotalValue)}
          </span>
        </div>
      </div>
    </Card>
  );
};

