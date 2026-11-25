import React from 'react';
import { EyeOutlined, InboxOutlined } from '@ant-design/icons';
import { Button , Table, type ColumnsType } from '@shared/ui';
import type { TileProduct } from '@features/products/types';

export interface ProductBatchTableProps {
  products: TileProduct[];
  onViewDetail: (product: TileProduct) => void;
  className?: string;
}

export const ProductBatchTable: React.FC<ProductBatchTableProps> = ({
  products,
  onViewDetail,
  className = '',
}) => {
  const columns: ColumnsType<TileProduct> = [
    {
      key: 'column-0',
      title: <>Mã SKU &amp; Tên Gạch</>,
      align: 'left',
      fixed: 'left',
      render: (_, prod) => (<div className=""><div className="font-bold text-text-main">{prod.name}</div>
                  <div className="font-mono text-(length:--font-size-sm) text-text-muted">{prod.sku}</div></div>),
    },
    {
      key: 'column-1',
      title: <>Nhãn Hàng</>,
      align: 'left',
      render: (_, prod) => (<div className=""><span className="inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-semibold bg-bg-app text-brand-dark border border-border-divider">
                    {prod.brand}
                  </span></div>),
    },
    {
      key: 'column-2',
      title: <>Quy Cách &amp; Kích Thước</>,
      align: 'left',
      render: (_, prod) => (<div className=""><div className="font-medium text-text-main">{prod.dimensions}</div>
                  <div className="text-(length:--font-size-sm) text-text-muted">{prod.packaging}</div></div>),
    },
    {
      key: 'column-3',
      title: <>Số Lô &amp; Mã Màu (Tone)</>,
      align: 'left',
      render: (_, prod) => (<div className=""><div className="font-semibold text-brand-dark">{prod.batchNumber}</div>
                  <div className="text-(length:--font-size-sm) text-text-secondary">{prod.colorTone}</div></div>),
    },
    {
      key: 'column-4',
      title: <>Giá Vốn BQ</>,
      align: 'right',
      render: (_, prod) => (<div className="text-right font-mono">{prod.importPriceAvg.toLocaleString('vi-VN')} đ/m²</div>),
    },
    {
      key: 'column-5',
      title: <>Giá Bán</>,
      align: 'right',
      render: (_, prod) => (<div className="text-right font-mono font-bold text-text-main">{prod.sellingPrice.toLocaleString('vi-VN')} đ/m²</div>),
    },
    {
      key: 'column-6',
      title: <>Tồn Thực Tế</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center font-bold text-text-main">{prod.stockQty.toLocaleString('vi-VN')} m²</div>),
    },
    {
      key: 'column-7',
      title: <>Khả Dụng</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center"><span
                    className={`rounded-full px-3 py-0.5 font-bold ${
                      prod.availableQty > 0
                        ? 'bg-brand-light text-brand-dark'
                        : 'bg-bg-app text-text-muted font-normal'
                    }`}
                  >
                    {prod.availableQty.toLocaleString('vi-VN')} m²
                  </span></div>),
    },
    {
      key: 'column-8',
      title: <>Vị Trí Kho</>,
      align: 'left',
      render: (_, prod) => (<div className=""><span className="text-(length:--font-size-sm) font-medium text-text-secondary">
                    {prod.warehouseLocation}
                  </span></div>),
    },
    {
      key: 'column-9',
      title: <>Thao Tác</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center"><Button
                    variant="outline"
                    size="sm"
                    icon={<EyeOutlined />}
                    onClick={() => onViewDetail(prod)}
                  >
                    Chi Tiết
                  </Button></div>),
    },
  ];

  return (
    <div className={`overflow-x-auto ${className}`}>
      <Table<TileProduct>
            rowKey="id"
            columns={columns}
            dataSource={products}
            pagination={false}
            scroll={{ x: 1400 }}
            locale={{ emptyText: <><InboxOutlined className="text-3xl mb-2 text-text-muted/60 block" />
                <div className="font-medium text-xs">Không tìm thấy sản phẩm gạch hoặc số lô phù hợp</div></> }}
          />
    </div>
  );
};
