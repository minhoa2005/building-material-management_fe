import React from 'react';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import type { PurchaseReceiptGroupBy, PurchaseReceiptTableRow } from './types';

export interface PurchaseReceiptTableProps {
  rows: PurchaseReceiptTableRow[];
  groupBy: PurchaseReceiptGroupBy;
}

export const PurchaseReceiptTable: React.FC<PurchaseReceiptTableProps> = ({
  rows,
  groupBy,
}) => {
  const getGroupTitle = () => {
    switch (groupBy) {
      case 'supplier':
        return 'Nhà Cung Cấp';
      case 'product':
        return 'Sản Phẩm / Quy Cách';
      case 'month':
        return 'Kỳ Báo Cáo (Tháng)';
    }
  };

  const columns: ColumnsType<PurchaseReceiptTableRow> = [
    {
      title: getGroupTitle(),
      key: 'group',
      width: 260,
      render: (_, r) => (
        <div>
          <span className="font-bold text-text-main text-xs block">{r.groupName}</span>
          {r.groupSubtext && (
            <span className="text-[11px] font-mono text-brand font-semibold block mt-0.5">
              {r.groupSubtext}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Số PO',
      dataIndex: 'poCount',
      key: 'poCount',
      width: 90,
      align: 'center',
      render: (count: number) => (
        <Tag className="rounded-full bg-bg-neutral font-semibold text-text-main border-border-divider text-xs px-2.5 py-0.5">
          {count} PO
        </Tag>
      ),
    },
    {
      title: 'SL & Giá Trị Đặt',
      key: 'ordered',
      width: 170,
      align: 'right',
      render: (_, r) => (
        <div className="text-right">
          <div className="font-bold text-text-main font-mono text-xs">
            {formatCurrency(r.orderedValue)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            {r.orderedBoxes.toLocaleString('vi-VN')} hộp ({r.orderedSqm.toLocaleString('vi-VN')} m²)
          </div>
        </div>
      ),
    },
    {
      title: 'SL & Giá Trị Nhận',
      key: 'received',
      width: 170,
      align: 'right',
      render: (_, r) => (
        <div className="text-right">
          <div className="font-bold text-brand font-mono text-xs">
            {formatCurrency(r.receivedValue)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            {r.receivedBoxes.toLocaleString('vi-VN')} hộp ({r.receivedSqm.toLocaleString('vi-VN')} m²)
          </div>
        </div>
      ),
    },
    {
      title: 'SL & Giá Trị Còn Lại',
      key: 'remaining',
      width: 170,
      align: 'right',
      render: (_, r) => (
        <div className="text-right">
          <div
            className={`font-black font-mono text-xs ${
              r.remainingValue > 0 ? 'text-brand' : 'text-text-muted'
            }`}
          >
            {formatCurrency(r.remainingValue)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            {r.remainingBoxes.toLocaleString('vi-VN')} hộp ({r.remainingSqm.toLocaleString('vi-VN')} m²)
          </div>
        </div>
      ),
    },
    {
      title: 'SL Lỗi & Tỉ Lệ Đạt',
      key: 'quality',
      width: 150,
      align: 'right',
      render: (_, r) => (
        <div className="text-right">
          <div className="font-semibold text-text-main text-xs">
            {r.passRate}% đạt chuẩn
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            {r.defectiveBoxes} hộp lỗi
          </div>
        </div>
      ),
    },
    {
      title: 'Số Ngày Giao TB',
      dataIndex: 'avgDeliveryDays',
      key: 'avgDeliveryDays',
      width: 130,
      align: 'right',
      render: (days: number) => (
        <span className="font-medium text-text-secondary text-xs">
          {days} ngày
        </span>
      ),
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden shadow-2xs">
      <div className="p-4 border-b border-border-divider/60 flex items-center justify-between">
        <h3 className="text-sm font-bold text-text-main">
          Bảng Dữ Liệu Chi Tiết ({rows.length} nhóm kết quả)
        </h3>
        <span className="text-[11px] text-text-muted">
          Giá trị tiền tệ quy đổi theo VNĐ &bull; Đơn vị gạch tính theo hộp / m²
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table<PurchaseReceiptTableRow>
          columns={columns}
          dataSource={rows}
          rowKey="key"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
          }}
          className="w-full"
        />
      </div>
    </Card>
  );
};
