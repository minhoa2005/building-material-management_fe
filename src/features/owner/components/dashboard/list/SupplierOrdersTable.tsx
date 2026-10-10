import React from 'react';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FilePdfOutlined,
  InboxOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Button, Table, type ColumnsType } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierOrder } from '@features/owner/types';

export interface SupplierOrdersTableProps {
  orders: SupplierOrder[];
  onReconciliation: (order: SupplierOrder) => void;
  className?: string;
}

export const SupplierOrdersTable: React.FC<SupplierOrdersTableProps> = ({
  orders,
  onReconciliation,
  className = '',
}) => {
  const columns: ColumnsType<SupplierOrder> = [
    {
      key: 'column-0',
      title: <>Mã PO &amp; Nhà Cung Cấp</>,
      align: 'left',
      fixed: 'left',
      render: (_, sup) => (<div className=""><div className="font-bold text-text-main">{sup.poCode}</div>
                  <div className="font-medium text-text-secondary">{sup.supplierName}</div>
                  <div className="text-[10px] text-text-muted">Ngày nhận DK: {sup.expectedDate}</div></div>),
    },
    {
      key: 'column-1',
      title: <>Mặt Hàng Đặt</>,
      align: 'left',
      render: (_, sup) => (<div className=""><div className="font-medium text-text-main">{sup.productName}</div></div>),
    },
    {
      key: 'column-2',
      title: <>Đặt / Xác Nhận</>,
      align: 'center',
      render: (_, sup) => (<div className="text-center font-mono"><span className="font-bold text-text-main">{sup.orderQty}</span> /{' '}
                  <span className="font-bold text-brand-dark">{sup.confirmedQty} m²</span></div>),
    },
    {
      key: 'column-3',
      title: <>Lô Thực Nhận Kho</>,
      align: 'left',
      render: (_, sup) => (<div className=""><span className="font-semibold text-brand-dark">{sup.batchReceived}</span></div>),
    },
    {
      key: 'column-4',
      title: <>Tổng Tiền &amp; Nợ</>,
      align: 'right',
      render: (_, sup) => (<div className="text-right font-mono"><div className="font-bold text-text-main">{formatCurrency(sup.totalValue)}</div>
                  <div className="text-[11px] text-text-secondary">Đã trả: {formatCurrency(sup.paidAmount)}</div>
                  <div className="text-[10px] text-text-main font-bold">
                    Còn nợ: {formatCurrency(sup.debtRemaining)}
                  </div></div>),
    },
    {
      key: 'column-5',
      title: <>Hóa Đơn VAT</>,
      align: 'center',
      render: (_, sup) => (<div className="text-center">{sup.vatInvoicePdfAttached ? (
                    <span className="inline-flex items-center gap-1 text-xs text-brand-dark font-medium">
                      <FilePdfOutlined /> {sup.vatInvoiceNumber}
                    </span>
                  ) : (
                    <span className="text-text-muted">Chưa đính kèm</span>
                  )}</div>),
    },
    {
      key: 'column-6',
      title: <>Trạng Thái</>,
      align: 'center',
      render: (_, sup) => (
        <div className="text-center">
          {sup.status === 'imported' ? (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
              <CheckCircleOutlined className="text-[10px]" /> Đã Nhập Kho
            </span>
          ) : sup.status === 'receiving' ? (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand-dark border border-brand/20">
              <SyncOutlined spin className="text-[10px]" /> Đang Kiểm Đếm
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-bg-app text-text-main border border-border-divider">
              <ClockCircleOutlined className="text-[10px]" /> NCC Đã Xác Nhận
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'column-7',
      title: <>Thao Tác</>,
      align: 'center',
      render: (_, sup) => (
        <div className="text-center">
          <Button
            variant="outline"
            size="sm"
            icon={<AuditOutlined />}
            onClick={() => onReconciliation(sup)}
          >
            Đối Soát Nợ
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className={`overflow-x-auto ${className}`}>
      <Table<SupplierOrder>
            rowKey="id"
            columns={columns}
            dataSource={orders}
            pagination={false}
            scroll={{ x: 1100 }}
            locale={{ emptyText: <><InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có đơn đặt hàng nhà máy nào</div></> }}
          />
    </div>
  );
};
