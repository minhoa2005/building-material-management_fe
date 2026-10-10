import React from 'react';
import { ArrowRightOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Button, Card, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { PackagingLevel, TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductPackagingTabProps {
  product: TileProductDetail;
  canConfigure: boolean;
  onConfigurePackaging: () => void;
}

export const ProductPackagingTab: React.FC<ProductPackagingTabProps> = React.memo(({
  product,
  canConfigure,
  onConfigurePackaging,
}) => {
  const columns: ColumnsType<PackagingLevel> = [
    {
      title: 'Tên Đơn Vị',
      dataIndex: 'name',
      key: 'name',
      render: (n) => <strong className="text-brand">{n}</strong>,
    },
    {
      title: 'Hệ Số Quy Đổi Về Viên',
      dataIndex: 'factor',
      key: 'factor',
      render: (f) => `${f} viên`,
    },
    {
      title: 'm²/Đơn Vị',
      dataIndex: 'sqm',
      key: 'sqm',
      render: (val) => `${val} m²`,
    },
    {
      title: 'Khối Lượng Ước Tính',
      dataIndex: 'weightKg',
      key: 'weightKg',
      render: (w) => (w ? `${w} kg` : '—'),
    },
    {
      title: 'Đơn Vị Nhập Mặc Định',
      dataIndex: 'isDefaultImport',
      key: 'isDefaultImport',
      render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
    },
    {
      title: 'Đơn Vị Xuất Mặc Định',
      dataIndex: 'isDefaultExport',
      key: 'isDefaultExport',
      render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
    },
  ];

  return (
    <div className="space-y-4 pt-2">
      <Card className="border-border-divider shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3.5">
          <div>
            <h3 className="text-sm font-bold text-text-main">
              Cấp Đóng Gói Hiện Tại &bull; 1 Viên = {product.sqmPerPiece} m²
            </h3>
            <p className="text-xs text-text-muted">
              Kho xuất nguyên hộp, không cắt lẻ gạch trong kho
            </p>
          </div>
          {canConfigure && <Button
            variant="primary"
            size="sm"
            onClick={onConfigurePackaging}
            rightIcon={<ArrowRightOutlined />}
          >
            Mở trang cấu hình chi tiết
          </Button>}
        </div>

        <Table
          columns={columns}
          dataSource={product.packaging}
          rowKey="id"
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
});

ProductPackagingTab.displayName = 'ProductPackagingTab';
