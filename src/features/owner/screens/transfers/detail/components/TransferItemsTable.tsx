import React, { useMemo } from 'react';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons';
import { Card, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TransferItem } from '@features/owner/ownerTypes';

interface TransferItemsTableProps {
  items: TransferItem[];
  formatVND: (num: number) => string;
}

export const TransferItemsTable: React.FC<TransferItemsTableProps> = React.memo(({
  items,
  formatVND,
}) => {
  const columns: ColumnsType<TransferItem> = useMemo(() => [
    {
      title: 'Sản Phẩm & Quy Cách',
      key: 'product',
      width: 260,
      render: (_, r) => (
        <div className="space-y-1">
          <div className="font-bold text-text-main text-xs">{r.productName}</div>
          <div className="text-[11px] font-mono text-text-muted">SKU: {r.productSku}</div>
          <div className="text-[10px] text-text-secondary">
            Đơn giá: <strong className="font-mono text-text-main">{formatVND(r.unitPrice)}</strong>/hộp ({r.sqmPerBox || 1.44} m²/hộp)
          </div>
        </div>
      ),
    },
    {
      title: 'Lô Hàng & Cỡ Gạch',
      key: 'lot',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1 text-xs">
          <div>
            <span className="text-[10px] text-text-muted">Mã lô: </span>
            <strong className="font-mono font-bold text-brand">{r.lotNumber}</strong>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span>Tone: <strong>{r.colorTone || 'N/A'}</strong></span>
            <span>•</span>
            <span>Cỡ: <strong className="font-mono">{r.calibre || 'N/A'}</strong></span>
          </div>
          {r.palletNo && (
            <div className="text-[10px] text-text-muted font-mono">Pallet: {r.palletNo}</div>
          )}
        </div>
      ),
    },
    {
      title: 'SL Xuất Kho',
      key: 'export',
      width: 130,
      align: 'right',
      render: (_, r) => {
        const sqm = r.totalSqm ?? Number((r.exportBoxes * (r.sqmPerBox || 1.44)).toFixed(2));
        return (
          <div className="space-y-0.5 text-xs text-right">
            <span className="font-mono font-bold text-text-main block">
              {r.exportBoxes} hộp
            </span>
            <span className="text-[11px] text-text-muted block">
              {sqm} m²
            </span>
          </div>
        );
      },
    },
    {
      title: 'SL Nhận Thực Tế',
      key: 'import',
      width: 130,
      align: 'right',
      render: (_, r) => {
        const sqm = Number((r.importBoxes * (r.sqmPerBox || 1.44)).toFixed(2));
        return (
          <div className="space-y-0.5 text-xs text-right">
            <span className="font-mono font-bold text-text-main block">
              {r.importBoxes} hộp
            </span>
            <span className="text-[11px] text-text-muted block">
              {sqm} m²
            </span>
          </div>
        );
      },
    },
    {
      title: 'Chênh Lệch',
      key: 'diff',
      width: 160,
      render: (_, r) => {
        if (r.diffBoxes === 0) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] text-brand font-semibold">
              <CheckCircleOutlined className="text-[10px]" /> Khớp 100%
            </span>
          );
        }

        const isShort = r.diffBoxes < 0;
        const diffSqm = Math.abs(Number((r.diffBoxes * (r.sqmPerBox || 1.44)).toFixed(2)));

        return (
          <div className="space-y-0.5 text-xs">
            <div className={`font-mono font-bold ${isShort ? 'text-status-error' : 'text-brand'}`}>
              {isShort ? `Thiếu ${Math.abs(r.diffBoxes)} hộp` : `Thừa ${r.diffBoxes} hộp`}
            </div>
            <div className="text-[11px] text-text-muted">
              ({diffSqm} m² • {formatVND(r.diffValue)})
            </div>
          </div>
        );
      },
    },
    {
      title: 'Vị Trí Xuất / Nhập',
      key: 'locations',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1 text-text-secondary">
            <EnvironmentOutlined className="text-[10px] text-text-muted" />
            <span className="text-[11px]">Xuất:</span>
            <strong className="font-mono text-text-main">{r.sourceLocation || 'K1-A-01-01'}</strong>
          </div>
          <div className="flex items-center gap-1 text-text-secondary">
            <ArrowRightOutlined className="text-[10px] text-brand" />
            <span className="text-[11px]">Nhập:</span>
            <strong className="font-mono text-brand">{r.destLocation || 'K2-B-01-01'}</strong>
          </div>
        </div>
      ),
    },
    {
      title: 'Ghi Chú & Biên Bản',
      key: 'notes',
      render: (_, r) => (
        <div className="text-xs space-y-1">
          {r.reason ? (
            <div className="text-[11px] p-1.5 rounded bg-status-error/10 border border-status-error/20 text-status-error">
              <strong>Lý do:</strong> {r.reason}
            </div>
          ) : r.note ? (
            <div className="text-text-secondary text-[11px]">{r.note}</div>
          ) : (
            <span className="text-text-muted text-[11px]">Không có ghi chú</span>
          )}
        </div>
      ),
    },
  ], [formatVND]);

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
      <div className="px-5 py-3.5 border-b border-border-divider flex items-center justify-between">
        <h3 className="font-bold text-text-main text-sm">
          Danh mục sản phẩm gạch điều chuyển ({items.length} dòng hàng)
        </h3>
        <span className="text-xs text-text-muted">
          Quy cách đóng gói: Hộp + m² nguyên vẹn
        </span>
      </div>

      <Table<TransferItem>
        dataSource={items}
        columns={columns}
        rowKey="id"
        pagination={false}
      />
    </Card>
  );
});

TransferItemsTable.displayName = 'TransferItemsTable';
