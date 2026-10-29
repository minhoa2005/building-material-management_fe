import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import { PURCHASE_ORDER_STATUS_LABELS } from '@features/purchase-orders/purchaseOrderTypes';

export interface SupplierOrdersTabProps {
  supplierId: string;
}

export const SupplierOrdersTab: React.FC<SupplierOrdersTabProps> = ({ supplierId }) => {
  const allOrders = useMemo(() => {
    return purchaseOrderStore.getOrders().filter((o) => o.supplierId === supplierId);
  }, [supplierId]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filteredOrders = useMemo(() => {
    return allOrders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (dateFrom && order.orderedAt < dateFrom) return false;
      if (dateTo && order.orderedAt > dateTo) return false;
      return true;
    });
  }, [allOrders, statusFilter, dateFrom, dateTo]);

  const handleReset = () => {
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const columns: ColumnsType<PurchaseOrder> = [
    {
      title: 'Mã Đơn PO',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (code: string, record) => (
        <Link
          to={`/purchase-orders/${record.id}`}
          className="font-mono font-bold text-brand hover:underline"
        >
          {code}
        </Link>
      ),
    },
    {
      title: 'Ngày Đặt Hàng',
      dataIndex: 'orderedAt',
      key: 'orderedAt',
      width: 130,
      render: (date: string) => <span className="text-xs text-text-main">{date}</span>,
    },
    {
      title: 'Tổng Giá Trị (VNĐ)',
      key: 'totalAmount',
      width: 170,
      align: 'right',
      render: (_, r) => {
        const subtotal = r.items.reduce(
          (sum, i) => sum + i.qtyBoxes * i.sqmPerBox * i.unitPrice,
          0,
        );
        const vatRate = r.vatRate ?? 10;
        const discount = r.discountAmount ?? 0;
        const total = Math.max(0, subtotal - discount) * (1 + vatRate / 100);
        return <span className="font-mono font-bold text-xs">{formatCurrency(total)}</span>;
      },
    },
    {
      title: 'SL Đã Nhận / SL Đặt',
      key: 'progress',
      width: 180,
      align: 'right',
      render: (_, r) => {
        const totalBoxes = r.items.reduce((sum, i) => sum + i.qtyBoxes, 0);
        const receivedBoxes = r.items.reduce((sum, i) => sum + i.receivedBoxes, 0);
        const percent = totalBoxes > 0 ? Math.round((receivedBoxes / totalBoxes) * 100) : 0;

        return (
          <div className="text-right">
            <span className="font-semibold text-text-main text-xs">
              {receivedBoxes.toLocaleString('vi-VN')} / {totalBoxes.toLocaleString('vi-VN')} hộp
            </span>
            <span className="block text-[11px] text-text-muted mt-0.5">
              Đạt {percent}%
            </span>
          </div>
        );
      },
    },
    {
      title: 'Hạn Giao Dự Kiến',
      dataIndex: 'expectedDeliveryDate',
      key: 'expectedDeliveryDate',
      width: 140,
      render: (date: string) => <span className="text-xs text-text-secondary">{date}</span>,
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status: PurchaseOrder['status']) => {
        const label = PURCHASE_ORDER_STATUS_LABELS[status] || status;
        let colorClass = 'bg-bg-neutral text-text-main border-border-divider';
        if (status === 'completed') {
          colorClass = 'bg-status-success/10 text-status-success border-status-success/30';
        } else if (status === 'confirmed' || status === 'sent') {
          colorClass = 'bg-brand-light text-brand border-border-brand/30';
        } else if (status === 'partially_received') {
          colorClass = 'bg-status-warning/10 text-status-warning border-status-warning/30';
        } else if (status === 'cancelled') {
          colorClass = 'bg-status-error/10 text-status-error border-status-error/30';
        }

        return <Tag className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>{label}</Tag>;
      },
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden shadow-2xs">
      {/* Filters Bar */}
      <div className="p-4 border-b border-border-divider/60 bg-bg-neutral/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-44">
            <label className="block text-[11px] font-semibold text-text-muted mb-1">
              Trạng thái đơn PO
            </label>
            <Select
              value={statusFilter}
              onChange={(val) => setStatusFilter(String(val))}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'draft', label: 'Nháp' },
                { value: 'sent', label: 'Đã gửi NCC' },
                { value: 'confirmed', label: 'NCC đã xác nhận' },
                { value: 'partially_received', label: 'Nhận một phần' },
                { value: 'completed', label: 'Hoàn tất' },
                { value: 'cancelled', label: 'Đã huỷ' },
              ]}
              className="w-full text-xs"
            />
          </div>

          <div className="w-36">
            <label className="block text-[11px] font-semibold text-text-muted mb-1">
              Từ ngày đặt
            </label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full text-xs"
            />
          </div>

          <div className="w-36">
            <label className="block text-[11px] font-semibold text-text-muted mb-1">
              Đến ngày đặt
            </label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full text-xs"
            />
          </div>
        </div>

        <Button
          variant="outline"
          size="small"
          leftIcon={<ReloadOutlined />}
          onClick={handleReset}
          className="self-end sm:self-auto text-xs"
        >
          Đặt lại bộ lọc
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table<PurchaseOrder>
          columns={columns}
          dataSource={filteredOrders}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showTotal: (total) => `Tổng cộng ${total} đơn mua hàng`,
          }}
          className="w-full"
        />
      </div>
    </Card>
  );
};

