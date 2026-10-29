import React from 'react';
import { Table, type ColumnsType } from '@shared/ui';
import { InboxOutlined } from '@ant-design/icons';
import { formatCurrency } from '@shared/lib/format';
import type { TileProduct } from '@features/products/types';

export interface InventoryReportTableProps {
  products: TileProduct[];
  className?: string;
}

export const InventoryReportTable: React.FC<InventoryReportTableProps> = ({
  products,
  className = '',
}) => {
  const columns: ColumnsType<TileProduct> = [
    {
      key: 'column-0',
      title: <>Mã SKU &amp; Tên Sản Phẩm</>,
      align: 'left',
      fixed: 'left',
      render: (_, p) => (<div className="font-medium text-text-main"><div>{p.name}</div>
                    <div className="text-[10px] font-mono text-text-muted">{p.sku}</div></div>),
    },
    {
      key: 'column-1',
      title: <>Số Lô &amp; Tone</>,
      align: 'left',
      render: (_, p) => (<div className=""><span className="font-semibold text-brand-dark">{p.batchNumber}</span>{' '}
                    <span className="text-[11px] text-text-muted">({p.colorTone})</span></div>),
    },
    {
      key: 'column-2',
      title: <>Tồn Đầu Kỳ</>,
      align: 'right',
      render: (_, p) => {
const initialStock = p.stockQty + 200;
return (<div className="text-right font-mono">{initialStock.toLocaleString('vi-VN')} m²</div>);
      },
    },
    {
      key: 'column-3',
      title: <>Nhập Trong Kỳ</>,
      align: 'right',
      render: (_, p) => {
const importStock = p.stockQty > 1000 ? 1000 : 0;
return (<div className="text-right font-mono text-brand-dark font-semibold">+{importStock.toLocaleString('vi-VN')} m²</div>);
      },
    },
    {
      key: 'column-4',
      title: <>Xuất Trong Kỳ</>,
      align: 'right',
      render: (_, p) => {
const initialStock = p.stockQty + 200;
const importStock = p.stockQty > 1000 ? 1000 : 0;
const exportStock = initialStock + importStock - p.stockQty;
return (<div className="text-right font-mono text-text-muted font-semibold">-{exportStock.toLocaleString('vi-VN')} m²</div>);
      },
    },
    {
      key: 'column-5',
      title: <>Tồn Cuối Kỳ</>,
      align: 'right',
      render: (_, p) => (<div className="text-right font-mono font-bold text-text-main">{p.stockQty.toLocaleString('vi-VN')} m²</div>),
    },
    {
      key: 'column-6',
      title: <>Giá Vốn BQ</>,
      align: 'right',
      render: (_, p) => (<div className="text-right font-mono">{p.importPriceAvg.toLocaleString('vi-VN')} đ</div>),
    },
    {
      key: 'column-7',
      title: <>Thành Tiền Tồn</>,
      align: 'right',
      render: (_, p) => {
const valuation = p.stockQty * p.importPriceAvg;
return (<div className="text-right font-mono font-bold text-brand-dark">{formatCurrency(valuation)}</div>);
      },
    },
  ];

  return (
    <div className={`overflow-x-auto ${className}`}>
      <Table<TileProduct>
            rowKey="id"
            columns={columns}
            dataSource={products}
            pagination={false}
            scroll={{ x: 1100 }}
            locale={{ emptyText: <><InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không có dữ liệu tồn kho</div></> }}
          />
    </div>
  );
};
