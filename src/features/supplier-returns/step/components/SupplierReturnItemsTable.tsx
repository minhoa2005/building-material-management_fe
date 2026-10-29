import React from 'react';
import { DeleteOutlined, PlusOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { Button, Card, EmptyState, Input, Select, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import type { TileProductDetail } from '@features/products/types';
import type { TileLot } from '@features/lots/types';
import type { WarehouseLocation } from '@features/warehouses/types';

export interface ReturnItemDraft {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  locationId: string;
  locationName: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox: number;
  stockQty: number; // SL tồn khả trả (read-only)
  requestedQty: number; // SL trả (boxes, > 0 and <= stockQty)
  unitPrice: number; // đơn giá nhập (auto)
  unit: string;
  reason: string; // lý do dòng <= 200
  error?: string;
}

export interface SupplierReturnItemsTableProps {
  items: ReturnItemDraft[];
  onAddItem: () => void;
  onUpdateItem: (index: number, updates: Partial<ReturnItemDraft>) => void;
  onRemoveItem: (index: number) => void;
  products: TileProductDetail[];
  lots: TileLot[];
  locations: WarehouseLocation[];
  tableError?: string;
}

export const SupplierReturnItemsTable: React.FC<SupplierReturnItemsTableProps> = ({
  items,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  products,
  lots,
  locations,
  tableError,
}) => {
  // Aggregate stats
  const totalBoxes = items.reduce((sum, item) => sum + (Number(item.requestedQty) || 0), 0);
  const totalSqm = items.reduce(
    (sum, item) => sum + (Number(item.requestedQty) || 0) * (item.sqmPerBox || 1.44),
    0,
  );
  const totalValue = items.reduce(
    (sum, item) =>
      sum +
      Math.round(
        (Number(item.requestedQty) || 0) * (item.sqmPerBox || 1.44) * (item.unitPrice || 0),
      ),
    0,
  );

  const columns: ColumnsType<ReturnItemDraft> = [
    {
      title: '#',
      key: 'index',
      width: 45,
      align: 'center',
      render: (_, __, idx) => <span className="text-text-muted text-xs">{idx + 1}</span>,
    },
    {
      title: (
        <span>
          Sản Phẩm <span className="text-status-error">*</span>
        </span>
      ),
      key: 'product',
      width: 260,
      render: (_, record, idx) => {
        return (
          <div className="space-y-1">
            <Select
              value={record.productId || undefined}
              onChange={(val) => {
                const prod = products.find((p) => p.id === val);
                if (prod) {
                  const boxPkg = prod.packaging?.find((pkg) => pkg.name === 'Hộp');
                  const sqm = boxPkg?.sqm || 1.44;
                  // Find lots for this product
                  const prodLots = lots.filter((l) => l.productId === prod.id);
                  const firstLot = prodLots[0];
                  onUpdateItem(idx, {
                    productId: prod.id,
                    productSku: prod.sku,
                    productName: prod.name,
                    unitPrice: prod.refPrice || 240000,
                    sqmPerBox: sqm,
                    lotNumber: firstLot ? firstLot.lotNumber : 'LOT-AUTO-01',
                    stockQty: firstLot ? firstLot.remainingBoxes : 50,
                    requestedQty: 1,
                    locationName: firstLot?.locationName || 'Khu Hàng Lỗi K2',
                    unit: `Hộp (${sqm} m²)`,
                  });
                }
              }}
              placeholder="-- Chọn sản phẩm --"
              className="w-full text-xs"
              options={products.map((p) => ({
                label: `${p.sku} - ${p.name}`,
                value: p.id,
              }))}
            />
            {record.productSku && (
              <div className="text-[11px] text-text-secondary flex items-center gap-1.5">
                <span className="font-mono font-semibold text-brand">{record.productSku}</span>
                <span>•</span>
                <span>{record.sqmPerBox} m²/hộp</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Lô Hàng <span className="text-status-error">*</span>
        </span>
      ),
      key: 'lotNumber',
      width: 170,
      render: (_, record, idx) => {
        const prodLots = lots.filter((l) => l.productId === record.productId);
        return (
          <div className="space-y-1">
            <Select
              value={record.lotNumber || undefined}
              onChange={(val) => {
                const chosenLot = prodLots.find((l) => l.lotNumber === val);
                onUpdateItem(idx, {
                  lotNumber: String(val),
                  stockQty: chosenLot ? chosenLot.remainingBoxes : record.stockQty,
                  locationName: chosenLot?.locationName || record.locationName,
                });
              }}
              placeholder="Chọn lô"
              className="w-full text-xs font-mono"
              options={
                prodLots.length > 0
                  ? prodLots.map((l) => ({
                      label: `${l.lotNumber} (Tồn: ${l.remainingBoxes}h)`,
                      value: l.lotNumber,
                    }))
                  : [
                      { label: record.lotNumber || 'LOT-2026-01', value: record.lotNumber || 'LOT-2026-01' },
                    ]
              }
            />
            {record.colorTone && (
              <span className="text-[10px] text-text-secondary block">
                Tone: {record.colorTone} {record.calibre ? `· Cỡ: ${record.calibre}` : ''}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Vị Trí Lấy <span className="text-status-error">*</span>
        </span>
      ),
      key: 'location',
      width: 170,
      render: (_, record, idx) => {
        return (
          <Select
            value={record.locationName || undefined}
            onChange={(val) => onUpdateItem(idx, { locationName: String(val) })}
            placeholder="Chọn vị trí kho"
            className="w-full text-xs"
            options={locations.map((loc) => ({
              label: `${loc.code} (${loc.zone})`,
              value: `${loc.code} (${loc.zone})`,
            }))}
          />
        );
      },
    },
    {
      title: 'SL Khả Trả',
      key: 'stockQty',
      width: 100,
      align: 'right',
      render: (_, record) => (
        <span className="font-mono text-xs font-semibold text-text-secondary">
          {record.stockQty} hộp
        </span>
      ),
    },
    {
      title: (
        <span>
          SL Trả (Hộp) <span className="text-status-error">*</span>
        </span>
      ),
      key: 'requestedQty',
      width: 125,
      render: (_, record, idx) => {
        const isExceeded = record.requestedQty > record.stockQty;
        const isInvalid = !record.requestedQty || record.requestedQty <= 0 || isExceeded;
        return (
          <div className="space-y-0.5">
            <Input
              type="number"
              min={1}
              max={record.stockQty}
              value={record.requestedQty || ''}
              onChange={(e) => {
                const num = parseInt(e.target.value, 10);
                onUpdateItem(idx, { requestedQty: isNaN(num) ? 0 : num });
              }}
              className={`w-full text-xs font-mono font-semibold text-right ${
                isInvalid ? 'border-status-error text-status-error' : ''
              }`}
            />
            {isExceeded && (
              <span className="text-[10px] text-status-error block font-medium">
                Vượt quá tồn khả trả ({record.stockQty})
              </span>
            )}
            {!isExceeded && record.requestedQty > 0 && (
              <span className="text-[10px] text-text-muted block text-right">
                ≈ {(record.requestedQty * (record.sqmPerBox || 1.44)).toFixed(2)} m²
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn Giá Nhập',
      key: 'unitPrice',
      width: 120,
      align: 'right',
      render: (_, record) => (
        <span className="font-mono text-xs text-text-main font-semibold">
          {formatCurrency(record.unitPrice)}
        </span>
      ),
    },
    {
      title: 'Thành Tiền',
      key: 'lineTotal',
      width: 125,
      align: 'right',
      render: (_, record) => {
        const itemVal = Math.round(
          (record.requestedQty || 0) * (record.sqmPerBox || 1.44) * (record.unitPrice || 0),
        );
        return (
          <span className="font-mono text-xs font-bold text-brand">
            {formatCurrency(itemVal)}
          </span>
        );
      },
    },
    {
      title: 'Lý Do Dòng (≤200kt)',
      key: 'reason',
      width: 180,
      render: (_, record, idx) => (
        <Input
          maxLength={200}
          value={record.reason}
          onChange={(e) => onUpdateItem(idx, { reason: e.target.value.slice(0, 200) })}
          placeholder="Lý do chi tiết..."
          className="w-full text-xs"
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 50,
      align: 'center',
      render: (_, __, idx) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRemoveItem(idx)}
          className="text-status-error hover:bg-status-error/10 p-1"
          title="Xoá dòng"
        >
          <DeleteOutlined />
        </Button>
      ),
    },
  ];

  return (
    <Card className="border-border-divider bg-white p-0 overflow-hidden rounded-xl shadow-2xs space-y-0">
      {/* Table Header */}
      <div className="p-4 sm:p-5 border-b border-border-divider/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <UnorderedListOutlined className="text-brand text-base" />
          <h2 className="text-base font-bold text-text-main m-0">
            Danh Sách Mặt Hàng Trả Về NCC ({items.length} dòng)
          </h2>
        </div>

        <Button
          variant="outline"
          leftIcon={<PlusOutlined />}
          onClick={onAddItem}
          className="text-xs font-semibold text-brand border-brand/40 hover:border-brand"
        >
          Thêm dòng hàng
        </Button>
      </div>

      {tableError && (
        <div className="px-5 py-2.5 bg-status-error/10 border-b border-status-error/20 text-xs text-status-error font-medium">
          {tableError}
        </div>
      )}

      {/* Table or Empty State */}
      {items.length === 0 ? (
        <div className="p-8">
          <EmptyState
            description="Chưa có mặt hàng nào trong yêu cầu trả. Hãy chọn phiếu nhập nguồn phía trên để tự động nạp hoặc nhấn 'Thêm dòng hàng'."
            action={
              <Button
                variant="primary"
                onClick={onAddItem}
                leftIcon={<PlusOutlined />}
                className="mt-2 text-xs"
              >
                Thêm dòng hàng ngay
              </Button>
            }
          />
        </div>
      ) : (
        <Table<ReturnItemDraft>
          columns={columns}
          dataSource={items}
          rowKey="id"
          pagination={false}
          scroll={{ x: 1050 }}
          className="border-none"
        />
      )}

      {/* Summary Footer Bar */}
      {items.length > 0 && (
        <div className="p-4 sm:p-5 bg-bg-neutral/40 border-t border-border-divider/60 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 text-text-secondary">
            <span>
              Tổng số dòng: <strong className="text-text-main font-bold">{items.length}</strong>
            </span>
            <span>•</span>
            <span>
              Tổng SL trả:{' '}
              <strong className="text-text-main font-bold font-mono">
                {totalBoxes} hộp
              </strong>{' '}
              ({totalSqm.toFixed(2)} m²)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-text-secondary font-semibold">Tổng giá trị hoàn trả:</span>
            <span className="font-mono text-base font-black text-brand">
              {formatCurrency(totalValue)}
            </span>
          </div>
        </div>
      )}
    </Card>
  );
};

