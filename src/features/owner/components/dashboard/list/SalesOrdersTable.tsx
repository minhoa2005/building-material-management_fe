import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Button, Table, type ColumnsType } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SalesOrderDelivery } from '@features/owner/types';

export interface SalesOrdersTableProps {
  orders: SalesOrderDelivery[];
  onViewDelivery: (order: SalesOrderDelivery) => void;
  className?: string;
}

export const SalesOrdersTable: React.FC<SalesOrdersTableProps> = ({
  orders,
  onViewDelivery,
  className = '',
}) => {
  const columns: ColumnsType<SalesOrderDelivery> = [
    {
      key: 'column-0',
      title: <>Mã Đơn &amp; Khách Hàng</>,
      align: 'left',
      fixed: 'left',
      render: (_, ord) => (<div className=""><div className="font-bold text-text-main">{ord.orderCode}</div>
                  <div className="text-[11px] font-medium text-text-secondary">
                    {ord.customerName}
                  </div>
                  <div className="text-[10px] text-text-muted">{ord.phone}</div></div>),
    },
    {
      key: 'column-1',
      title: <>Mặt Hàng &amp; Lô Phân Bổ</>,
      align: 'left',
      render: (_, ord) => (<div className=""><div className="font-medium text-text-main">{ord.productName}</div>
                  <div className="text-[11px] text-text-secondary">
                    Phân bổ: <span className="font-semibold text-brand-dark">{ord.batchAllocated}</span>
                  </div>
                  {ord.isDifferentBatchWarning && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-status-error/10 px-1.5 py-0.5 text-[10px] font-bold text-status-error border border-status-error/20">
                      <AlertOutlined /> Xuất 2 lô khác màu
                    </span>
                  )}</div>),
    },
    {
      key: 'column-2',
      title: <>Khối Lượng</>,
      align: 'center',
      render: (_, ord) => (<div className="text-center font-bold text-text-main">{ord.totalQty} m²</div>),
    },
    {
      key: 'column-3',
      title: <>Tiến Độ Giao</>,
      align: 'center',
      render: (_, ord) => (<div className="text-center"><div className="font-bold text-brand-dark">
                    {ord.deliveredQty} / {ord.totalQty} m²
                  </div>
                  <div className="text-[10px] text-text-muted">
                    (Đợt {ord.currentPhase}/{ord.deliveryPhases})
                  </div></div>),
    },
    {
      key: 'column-4',
      title: <>Tổng Tiền &amp; Cọc</>,
      align: 'right',
      render: (_, ord) => (<div className="text-right font-mono"><div className="font-bold text-text-main">{formatCurrency(ord.totalAmount)}</div>
                  <div className="text-[11px] text-text-secondary">
                    Đã cọc: {formatCurrency(ord.depositAmount)}
                  </div>
                  <div className="text-[10px] text-text-main font-semibold">
                    Còn nợ: {formatCurrency(ord.remainingAmount)}
                  </div></div>),
    },
    {
      key: 'column-5',
      title: <>Lái Xe &amp; Thu Tiền</>,
      align: 'left',
      render: (_, ord) => (<div className="">{ord.driverName ? (
                    <div>
                      <div className="font-medium text-text-main">{ord.driverName}</div>
                      <div className="text-[10px] text-text-muted">{ord.truckPlate}</div>
                      {ord.cashCollectedByDriver ? (
                        <div className="text-[11px] font-bold text-brand-dark">
                          Đã thu: {formatCurrency(ord.cashCollectedByDriver)}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-text-muted">Chưa điều xe</span>
                  )}</div>),
    },
    {
      key: 'column-6',
      title: <>Hóa Đơn MISA</>,
      align: 'center',
      render: (_, ord) => (
        <div className="text-center">
          {ord.misaInvoiceStatus === 'exported' ? (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
              <CheckCircleOutlined className="text-[10px]" /> Đã Xuất HĐĐT
            </span>
          ) : ord.misaInvoiceStatus === 'draft' ? (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand-dark border border-brand/20">
              <FileTextOutlined className="text-[10px]" /> Bản Nháp
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-bg-app text-text-muted border border-border-divider">
              <CloseCircleOutlined className="text-[10px]" /> Chưa Xuất
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'column-7',
      title: <>Thao Tác</>,
      align: 'center',
      render: (_, ord) => (<div className="text-center"><Button
                    variant="outline"
                    size="sm"
                    onClick={() => onViewDelivery(ord)}
                  >
                    Xem Đợt Giao
                  </Button></div>),
    },
  ];

  return (
    <div className={`overflow-x-auto ${className}`}>
      <Table<SalesOrderDelivery>
            rowKey="id"
            columns={columns}
            dataSource={orders}
            pagination={false}
            scroll={{ x: 1100 }}
            locale={{ emptyText: <><InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có đơn bán hàng nào trong danh sách</div></> }}
          />
    </div>
  );
};
