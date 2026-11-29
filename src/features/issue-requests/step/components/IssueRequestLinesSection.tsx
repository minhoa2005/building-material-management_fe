import React, { useState } from 'react';
import {
  BarcodeOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Checkbox, Input, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { IssueRequestLineItem } from '@features/issue-requests/issueRequestTypes';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';
import { type LineStockStatus, isWarehouseMatch } from '../hooks/useIssueRequestCreate';
import { formatCurrency } from '@shared/lib/format';
import { ISSUE_REQUEST_CURRENCY } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestLinesSectionProps {
  items: IssueRequestLineItem[];
  products: TileProductDetail[];
  lots: TileLot[];
  selectedWarehouseName: string;
  barcodeInput: string;
  onChangeBarcodeInput: (val: string) => void;
  onBarcodeSearch: (code: string) => void;
  onAddLineItem: (prod: TileProductDetail) => void;
  onRemoveLineItem: (lineId: string) => void;
  onUpdateLineItem: (lineId: string, patch: Partial<IssueRequestLineItem>) => void;
  getLineStockStatus: (line: IssueRequestLineItem) => LineStockStatus;
}

export const IssueRequestLinesSection: React.FC<IssueRequestLinesSectionProps> = React.memo(
  ({
    items,
    products,
    lots,
    selectedWarehouseName,
    barcodeInput,
    onChangeBarcodeInput,
    onBarcodeSearch,
    onAddLineItem,
    onRemoveLineItem,
    onUpdateLineItem,
    getLineStockStatus,
  }) => {
    const [selectedProductToAdd, setSelectedProductToAdd] = useState<string>('');

    const availableProductsToAdd = products.filter(
      (p) => !items.some((item) => item.productId === p.id),
    );

    const productOptions = availableProductsToAdd.map((p) => ({
      value: p.id,
      label: `${p.sku}, ${p.name} (${p.brand} - Men ${p.surface})`,
    }));

    const formatVND = (num: number) => formatCurrency(num, ISSUE_REQUEST_CURRENCY);

    const columns: ColumnsType<IssueRequestLineItem> = [
      {
        title: 'STT',
        key: 'index',
        width: 50,
        align: 'center',
        render: (_, __, idx) => <span className="text-xs text-text-muted">{idx + 1}</span>,
      },
      {
        title: 'Sản Phẩm & Quy Cách',
        key: 'product',
        width: 250,
        render: (_, line) => {
          const prod = products.find((p) => p.id === line.productId);
          const boxPkg = prod?.packaging.find((pkg) => pkg.name === 'Hộp');
          return (
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-xs text-brand">{line.productSku}</span>
                <span className="text-(length:--font-size-sm) text-text-muted">{line.brand}</span>
              </div>
              <strong className="block text-xs text-text-main line-clamp-1">{line.productName}</strong>
              <div className="text-(length:--font-size-sm) text-text-muted">
                Quy cách: {boxPkg ? `${boxPkg.factor} v/hộp (${boxPkg.sqm} m², ${boxPkg.weightKg || 25} kg)` : '1.44 m²/hộp'}
              </div>
            </div>
          );
        },
      },
      {
        title: 'ĐVT & SL Cần',
        key: 'qtyInput',
        width: 170,
        render: (_, line) => (
          <div className="space-y-2">
            <div className="flex items-center gap-1">
              <Select
                size="small"
                className="w-20"
                value={line.unit}
                onChange={(unit: 'sqm' | 'box') => onUpdateLineItem(line.id, { unit })}
                options={[
                  { value: 'sqm', label: 'm²' },
                  { value: 'box', label: 'Hộp' },
                ]}
              />
              <Input
                size="small"
                type="number"
                min="0.01"
                step={line.unit === 'box' ? '1' : '0.01'}
                value={line.requiredQty || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  onUpdateLineItem(line.id, { requiredQty: val });
                }}
                className="w-24 text-right font-mono"
              />
            </div>
            {line.unit === 'sqm' && (
              <div className="flex items-center gap-1 text-(length:--font-size-sm) text-text-muted">
                <span>Hao hụt:</span>
                <Input
                  size="small"
                  type="number"
                  min="0"
                  max="15"
                  value={line.lossRate}
                  onChange={(e) => {
                    const rate = Math.min(15, Math.max(0, parseFloat(e.target.value) || 0));
                    onUpdateLineItem(line.id, { lossRate: rate });
                  }}
                  className="w-14! text-center font-mono py-0.5! h-6! text-xs"
                />
                <span>%</span>
              </div>
            )}
          </div>
        ),
      },
      {
        title: 'Quy Đổi Xuất',
        key: 'computed',
        width: 150,
        render: (_, line) => (
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-text-main">
              {line.issueQtyBoxes} <span className="font-normal text-text-muted">hộp</span>
            </div>
            <div className="text-xs text-brand font-semibold">
              ≈ {line.actualSqm.toLocaleString()} <span className="font-normal text-text-muted">m² thực</span>
            </div>
            <div className="text-(length:--font-size-sm) text-text-muted">
              {line.weightKg.toLocaleString()} kg
            </div>
          </div>
        ),
      },
      {
        title: 'Lô Chỉ Định & Cảnh Báo Tồn',
        key: 'lotAndStock',
        width: 280,
        render: (_, line) => {
          const stock = getLineStockStatus(line);
          const warehouseLots = lots.filter(
            (l) =>
              l.productId === line.productId &&
              isWarehouseMatch(l.warehouseName, selectedWarehouseName) &&
              l.qualityStatus !== 'quarantine',
          );

          const lotOptions = [
            {
              value: '',
              label: 'Kho tự gán theo lô tối ưu (1 dòng = 1 lô)',
            },
            ...warehouseLots.map((l) => {
              const availB = Math.max(0, l.remainingBoxes - (l.reservedBoxes ?? 0));
              const sqm = l.sqmPerBox ?? (l.remainingBoxes ? l.remainingSqm / l.remainingBoxes : 1.44);
              const availS = Math.round(availB * sqm * 100) / 100;
              return {
                value: l.id,
                label: `${l.lotNumber} (${l.colorTone}) - Còn ${availS} m²`,
              };
            }),
          ];

          return (
            <div className="space-y-2">
              <Select
                size="small"
                className="w-full text-xs"
                value={line.assignedLotId || ''}
                onChange={(val: string) => {
                  const assignedLot = warehouseLots.find((l) => l.id === val);
                  onUpdateLineItem(line.id, {
                    assignedLotId: val || undefined,
                    assignedLotNumber: assignedLot?.lotNumber,
                    assignedLotTone: assignedLot?.colorTone,
                  });
                }}
                options={lotOptions}
                placeholder="Chọn lô nếu khách yêu cầu trùng tone"
              />

              <div className="flex flex-wrap items-center gap-2 text-(length:--font-size-sm)">
                <span className="text-text-muted">
                  Tồn {selectedWarehouseName}: <strong>{stock.totalAvailSqm} m²</strong>
                  {stock.largestLotSqm > 0 && (
                    <> (lô lớn nhất: <strong className="text-brand">{stock.largestLotSqm} m²</strong>)</>
                  )}
                </span>
              </div>

              {/* Over stock alert */}
              {stock.isOverStock && (
                <div className="rounded-sm bg-status-warning/10 border border-status-warning/30 p-2 text-(length:--font-size-sm) text-status-warning flex items-start gap-1">
                  <ExclamationCircleOutlined className="mt-0.5 shrink-0" />
                  <span>
                    Vượt tồn kho khả dụng {stock.overStockDiff} m²! Cần kiểm tra tồn hoặc lưu nháp.
                  </span>
                </div>
              )}

              {/* Multi-lot split alert */}
              {stock.isMultiLotNeeded && (
                <div className="rounded-sm bg-status-warning/10 border border-status-warning/30 p-2 text-(length:--font-size-sm) text-status-warning space-y-1">
                  <div className="flex items-start gap-1">
                    <WarningOutlined className="mt-0.5 shrink-0" />
                    <span>
                      Không có lô đơn lẻ nào đủ {line.actualSqm} m² (lô lớn nhất: {stock.largestLotSqm} m²). Phải ghép nhiều lô, có thể lệch tone.
                    </span>
                  </div>
                  <Checkbox
                    checked={Boolean(line.acceptMultiLot)}
                    onChange={(e) =>
                      onUpdateLineItem(line.id, { acceptMultiLot: e.target.checked })
                    }
                    className="text-xs font-semibold"
                  >
                    Khách đồng ý nhận khác lô
                  </Checkbox>
                </div>
              )}
            </div>
          );
        },
      },
      {
        title: 'Đơn Giá & Thành Tiền',
        key: 'price',
        width: 170,
        align: 'right',
        render: (_, line) => (
          <div className="text-right space-y-0.5">
            <div className="text-xs text-text-muted">{formatVND(line.unitPrice)}/m²</div>
            <strong className="block text-sm text-brand font-mono font-bold">
              {formatVND(line.totalAmount)}
            </strong>
          </div>
        ),
      },
      {
        title: 'Ghi Chú',
        key: 'notes',
        width: 150,
        render: (_, line) => (
          <Input
            size="small"
            value={line.notes || ''}
            onChange={(e) => onUpdateLineItem(line.id, { notes: e.target.value })}
            placeholder="Ghi chú dòng..."
            maxLength={200}
            className="text-xs"
          />
        ),
      },
      {
        title: '',
        key: 'action',
        width: 50,
        align: 'center',
        render: (_, line) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRemoveLineItem(line.id)}
            className="px-2! text-text-muted hover:text-status-danger"
            title="Xoá dòng"
          >
            <DeleteOutlined />
          </Button>
        ),
      },
    ];

    return (
      <Card className="border-border-divider shadow-xs">
        <div className="border-b border-border-divider/70 pb-3 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
              2
            </span>
            <h2 className="text-sm font-bold text-text-main">
              Danh Sách Gạch Ốp Lát Cần Xuất
            </h2>
            <Tag color="default" className="text-xs">
              {items.length} dòng sản phẩm
            </Tag>
          </div>

          {/* Quick barcode scanner & add product controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Barcode input */}
            <div className="flex items-center gap-1">
              <Input
                size="small"
                value={barcodeInput}
                onChange={(e) => onChangeBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onBarcodeSearch(barcodeInput);
                  }
                }}
                placeholder="Quét mã vạch / SKU..."
                prefix={<BarcodeOutlined className="text-text-muted" />}
                className="w-48 text-xs font-mono"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => onBarcodeSearch(barcodeInput)}
                className="text-xs"
              >
                Quét
              </Button>
            </div>

            {/* Add product dropdown */}
            <div className="flex items-center gap-1">
              <Select
                size="small"
                className="w-56 text-xs"
                value={selectedProductToAdd || undefined}
                onChange={(val: string) => setSelectedProductToAdd(val)}
                options={productOptions}
                placeholder="+ Thêm sản phẩm gạch..."
              />
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedProductToAdd}
                onClick={() => {
                  const prod = products.find((p) => p.id === selectedProductToAdd);
                  if (prod) {
                    onAddLineItem(prod);
                    setSelectedProductToAdd('');
                  }
                }}
                leftIcon={<PlusOutlined />}
                className="text-xs"
              >
                Thêm
              </Button>
            </div>
          </div>
        </div>

        {/* Lines Table */}
        <Table<IssueRequestLineItem>
          columns={columns}
          dataSource={items}
          rowKey="id"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-text-main">
                  Chưa có sản phẩm nào trong yêu cầu xuất kho
                </p>
                <p className="text-xs text-text-muted">
                  Vui lòng quét mã barcode hoặc chọn sản phẩm từ danh mục phía trên để thêm dòng hàng.
                </p>
              </div>
            ),
          }}
        />
      </Card>
    );
  },
);

IssueRequestLinesSection.displayName = 'IssueRequestLinesSection';


