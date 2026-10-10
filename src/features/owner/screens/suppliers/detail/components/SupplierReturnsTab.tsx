import React, { useMemo } from 'react';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import { ownerStore } from '@features/owner/ownerStore';
import type { SupplierReturnOrder } from '@features/owner/ownerTypes';

export interface SupplierReturnsTabProps {
  supplierCode: string;
  supplierName: string;
}

export const SupplierReturnsTab: React.FC<SupplierReturnsTabProps> = ({
  supplierCode,
  supplierName,
}) => {
  const returns = useMemo(() => {
    return ownerStore
      .getSupplierReturns()
      .filter(
        (r) =>
          (r.supplierCode && r.supplierCode.toUpperCase() === supplierCode.toUpperCase()) ||
          (r.supplierName && r.supplierName.toLowerCase() === supplierName.toLowerCase()),
      );
  }, [supplierCode, supplierName]);

  const columns: ColumnsType<SupplierReturnOrder> = [
    {
      title: 'Mã Yêu Cầu',
      dataIndex: 'code',
      key: 'code',
      width: 160,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Ngày Tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (v) => <span className="text-xs text-text-main">{v}</span>,
    },
    {
      title: 'Kho Xuất Trả',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 150,
      render: (v) => <span className="text-xs text-text-secondary">{v}</span>,
    },
    {
      title: 'Lý Do Trả Hàng',
      dataIndex: 'notes',
      key: 'notes',
      render: (v) => <span className="text-xs text-text-secondary line-clamp-2">{v || 'N/A'}</span>,
    },
    {
      title: 'Giá Trị Trả (VNĐ)',
      dataIndex: 'returnTotalValue',
      key: 'returnTotalValue',
      width: 170,
      align: 'right',
      render: (v: number) => (
        <span className="font-mono font-bold text-xs text-status-error">
          {formatCurrency(v)}
        </span>
      ),
    },
    {
      title: 'Hình Thức Bù',
      dataIndex: 'compensationType',
      key: 'compensationType',
      width: 140,
      render: (type: string) => {
        let label = 'Trừ công nợ';
        if (type === 'refund') label = 'Hoàn tiền';
        if (type === 'exchange') label = 'Đổi hàng mới';
        return <Tag className="rounded-full bg-bg-neutral text-xs text-text-secondary">{label}</Tag>;
      },
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: SupplierReturnOrder['status']) => {
        let label = 'Chờ duyệt';
        let colorClass = 'bg-status-warning/10 text-status-warning border-status-warning/30';
        if (status === 'approved') {
          label = 'Đã duyệt';
          colorClass = 'bg-status-success/10 text-status-success border-status-success/30';
        } else if (status === 'rejected') {
          label = 'Từ chối';
          colorClass = 'bg-status-error/10 text-status-error border-status-error/30';
        }

        return <Tag className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>{label}</Tag>;
      },
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden shadow-2xs">
      <div className="p-4 border-b border-border-divider/60 flex items-center justify-between">
        <h3 className="text-sm font-bold text-text-main">
          Hồ Sơ Yêu Cầu Trả Hàng Về Nhà Cung Cấp ({returns.length} hồ sơ)
        </h3>
        <span className="text-[11px] text-text-muted">
          Theo dõi hàng lỗi KCS và tiến trình xử lý bù trừ công nợ
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table<SupplierReturnOrder>
          columns={columns}
          dataSource={returns}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          className="w-full"
        />
      </div>
    </Card>
  );
};
