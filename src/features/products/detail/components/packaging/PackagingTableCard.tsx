import React from 'react';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Button, Card, Input, Radio, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { PackagingLevel, TileProductDetail } from '@features/products/types';

export interface PackagingTableCardProps {
  product: TileProductDetail;
  levels: PackagingLevel[];
  onUpdateRow: (
    index: number,
    field: keyof PackagingLevel,
    value: string | number | boolean | undefined,
  ) => void;
  onSetDefaultImport: (index: number) => void;
  onSetDefaultExport: (index: number) => void;
  onAddRow: () => void;
  onRemoveRow: (index: number) => void;
  previewText: string;
}

export const PackagingTableCard: React.FC<PackagingTableCardProps> = React.memo(({
  product,
  levels,
  onUpdateRow,
  onSetDefaultImport,
  onSetDefaultExport,
  onAddRow,
  onRemoveRow,
  previewText,
}) => {
  const sqmPerPiece = product.sqmPerPiece || 0.36;

  const packagingColumns: ColumnsType<PackagingLevel> = [
    {
      title: 'Tên Đơn Vị',
      key: 'name',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="font-bold text-brand">Viên (Cơ bản)</span>
        ) : (
          <Input
            value={row.name}
            onChange={(e) => onUpdateRow(index, 'name', e.target.value)}
            className="w-28"
          />
        );
      },
    },
    {
      title: 'Quy Đổi Về Viên',
      key: 'factor',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="font-mono font-bold text-text-muted">1</span>
        ) : (
          <Input
            type="number"
            value={row.factor}
            onChange={(e) => onUpdateRow(index, 'factor', Number(e.target.value))}
            className="w-24 font-mono font-bold"
          />
        );
      },
    },
    {
      title: 'm²/Đơn Vị (Tự tính)',
      key: 'sqm',
      render: (_, row) => (
        <span className="font-mono font-bold text-brand">{row.sqm} m²</span>
      ),
    },
    {
      title: 'ĐV Nhập Mặc Định',
      key: 'isDefaultImport',
      align: 'center',
      render: (_, row, index) => (
        <Radio
          checked={row.isDefaultImport}
          onChange={() => onSetDefaultImport(index)}
        />
      ),
    },
    {
      title: 'ĐV Xuất Mặc Định',
      key: 'isDefaultExport',
      align: 'center',
      render: (_, row, index) => (
        <Radio
          checked={row.isDefaultExport}
          onChange={() => onSetDefaultExport(index)}
        />
      ),
    },
    {
      title: 'Trọng Lượng (kg)',
      key: 'weightKg',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="text-text-muted">—</span>
        ) : (
          <Input
            type="number"
            value={row.weightKg || ''}
            onChange={(e) => onUpdateRow(index, 'weightKg', Number(e.target.value))}
            placeholder={row.name === 'Hộp' ? 'Bắt buộc (kg)' : 'kg'}
            className="w-24"
          />
        );
      },
    },
    {
      title: 'Xoá',
      key: 'action',
      align: 'center',
      render: (_, _row, index) => {
        const isBase = index === 0;
        if (isBase) return null;
        return (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRemoveRow(index)}
            className="text-status-error hover:bg-status-error/10 h-7! w-7! p-0!"
            leftIcon={<DeleteOutlined />}
            aria-label="Xoá cấp đóng gói"
          />
        );
      },
    },
  ];

  return (
    <>
      {/* Thông tin tham chiếu m²/viên */}
      <Card className="border-border-divider bg-bg-neutral-pill/50">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
          <div>
            <p className="font-bold text-text-main text-sm">{product.name || product.sku}</p>
            <p className="text-text-muted mt-0.5">
              Kích thước: {product.dimensions.length}×{product.dimensions.width} mm &bull; Hệ số gốc:{' '}
              <strong className="text-brand">{sqmPerPiece} m²/viên</strong>
            </p>
          </div>
          <div className="bg-white p-2.5 rounded-lg border border-border-divider text-right">
            <span className="text-text-muted block text-[11px]">Đơn vị xuất kho bắt buộc với gạch:</span>
            <span className="font-bold text-brand">HỘP (Xuất nguyên hộp 100%)</span>
          </div>
        </div>
      </Card>

      {/* Bảng cấu hình cấp đóng gói */}
      <Card className="border-border-divider">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand" />
            Bảng Cấp Đóng Gói (Đơn Vị Tính &amp; Hệ Số Quy Đổi Về Viên)
          </h2>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<PlusOutlined />}
            onClick={onAddRow}
          >
            + Thêm cấp đóng gói
          </Button>
        </div>

        <Table<PackagingLevel>
          columns={packagingColumns}
          dataSource={levels}
          rowKey="id"
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
        />

        {/* Khối xem trước tỉ lệ quy đổi */}
        <div className="mt-4 rounded-lg bg-bg-neutral-pill p-3 border border-border-divider flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <CheckCircleOutlined className="text-brand text-sm" />
            <span className="font-semibold text-text-main">Xem trước tỉ lệ cấp:</span>
            <span
              className="text-brand font-medium"
              dangerouslySetInnerHTML={{ __html: previewText || 'Chưa đủ thông số đóng gói' }}
            />
          </div>
          <span className="text-[11px] text-text-muted">
            Kho chỉ xuất nguyên Hộp để đảm bảo đồng nhất tone và tránh vỡ nứt
          </span>
        </div>
      </Card>
    </>
  );
});

PackagingTableCard.displayName = 'PackagingTableCard';

