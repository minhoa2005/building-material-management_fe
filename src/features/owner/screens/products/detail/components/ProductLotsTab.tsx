import { memo, useMemo, useState } from 'react';
import { AdvancedSearchDrawer, Card, EmptyState, Form, SearchFilterInput, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TileLot } from '@features/owner/ownerTypes';

export interface ProductLotsTabProps {
  lots: TileLot[];
  warehouseFilter: string;
  onWarehouseFilterChange: (val: string) => void;
  isSales?: boolean;
  oddLotThreshold?: number;
}

const sqmPerBox = (lot: TileLot) =>
  lot.sqmPerBox ?? (lot.remainingBoxes ? lot.remainingSqm / lot.remainingBoxes : 0);
const availableBoxes = (lot: TileLot) =>
  lot.qualityStatus === 'quarantine' ? 0 : Math.max(0, lot.remainingBoxes - (lot.reservedBoxes ?? 0));
const quantity = (boxes: number, sqm: number) =>
  `${boxes.toLocaleString('vi-VN')} hộp · ${sqm.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;

export const ProductLotsTab = memo(
  ({
    lots,
    warehouseFilter,
    onWarehouseFilterChange,
    isSales = false,
    oddLotThreshold = 10,
  }: ProductLotsTabProps) => {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [draftWarehouse, setDraftWarehouse] = useState(warehouseFilter);

    const warehouseOptions = useMemo(
      () => [
        { value: 'all', label: 'Tất cả các kho' },
        ...[...new Set(lots.map((lot) => lot.warehouseName))].map((name) => ({
          value: name,
          label: name,
        })),
      ],
      [lots],
    );

    const filtered = useMemo(() => {
      let result = lots.filter(
        (lot) =>
          (!isSales || lot.qualityStatus !== 'quarantine') &&
          (warehouseFilter === 'all' || lot.warehouseName === warehouseFilter) &&
          `${lot.lotNumber} ${lot.colorTone} ${lot.calibre} ${lot.locationName || ''}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      );

      // In Sales mode, sort lots by available quantity descending so larger lots are prioritized
      if (isSales) {
        result = [...result].sort((a, b) => {
          const aAvail = availableBoxes(a) * sqmPerBox(a);
          const bAvail = availableBoxes(b) * sqmPerBox(b);
          return bAvail - aAvail;
        });
      }

      return result;
    }, [lots, query, warehouseFilter, isSales]);

    const totals = filtered.reduce(
      (sum, lot) => ({
        available: sum.available + availableBoxes(lot),
        availableSqm: sum.availableSqm + availableBoxes(lot) * sqmPerBox(lot),
        reserved: sum.reserved + (lot.reservedBoxes ?? 0),
        reservedSqm: sum.reservedSqm + (lot.reservedBoxes ?? 0) * sqmPerBox(lot),
      }),
      { available: 0, availableSqm: 0, reserved: 0, reservedSqm: 0 },
    );

    const columns: ColumnsType<TileLot> = useMemo(() => {
      if (isSales) {
        return [
          { title: 'Mã Lô', dataIndex: 'lotNumber', key: 'lot', width: 170 },
          {
            title: 'Tone Màu · Cỡ Gạch',
            key: 'tone',
            width: 200,
            render: (_, lot) => (
              <span>
                <strong className="block text-brand">{lot.colorTone}</strong>
                <span className="text-text-muted">{lot.calibre}</span>
              </span>
            ),
          },
          { title: 'Kho Lưu Trữ', dataIndex: 'warehouseName', key: 'warehouse', width: 160 },
          {
            title: 'SL Khả Dụng',
            key: 'available',
            width: 190,
            render: (_, lot) => (
              <span className="font-semibold text-status-success">
                {quantity(availableBoxes(lot), availableBoxes(lot) * sqmPerBox(lot))}
              </span>
            ),
          },
          {
            title: 'Giữ Chỗ',
            key: 'reserved',
            width: 160,
            render: (_, lot) => (
              <span className="text-text-muted">
                {quantity(lot.reservedBoxes ?? 0, (lot.reservedBoxes ?? 0) * sqmPerBox(lot))}
              </span>
            ),
          },
          {
            title: 'Phân Loại Lô',
            key: 'oddLot',
            width: 180,
            render: (_, lot) => {
              const availSqm = availableBoxes(lot) * sqmPerBox(lot);
              const isOdd = availSqm < oddLotThreshold;
              return (
                <Tag color={isOdd ? 'warning' : 'success'}>
                  {isOdd ? `Lô lẻ (< ${oddLotThreshold} m²)` : 'Đủ nguyên công trình'}
                </Tag>
              );
            },
          },
        ];
      }

      return [
        { title: 'Lô', dataIndex: 'lotNumber', key: 'lot', width: 180 },
        {
          title: 'Tone · Cỡ',
          key: 'tone',
          width: 200,
          render: (_, lot) => (
            <span>
              {lot.colorTone}
              <br />
              {lot.calibre}
            </span>
          ),
        },
        { title: 'Kho', dataIndex: 'warehouseName', key: 'warehouse', width: 170 },
        { title: 'Vị trí', dataIndex: 'locationName', key: 'location', width: 130 },
        {
          title: 'Khả dụng',
          key: 'available',
          width: 180,
          render: (_, lot) => quantity(availableBoxes(lot), availableBoxes(lot) * sqmPerBox(lot)),
        },
        {
          title: 'Giữ chỗ',
          key: 'reserved',
          width: 180,
          render: (_, lot) =>
            quantity(lot.reservedBoxes ?? 0, (lot.reservedBoxes ?? 0) * sqmPerBox(lot)),
        },
        {
          title: 'Trạng thái',
          key: 'status',
          width: 190,
          render: (_, lot) =>
            lot.qualityStatus === 'quarantine' ? (
              <span className="text-status-error">
                Chờ xử lý · {quantity(lot.remainingBoxes, lot.remainingSqm)}
              </span>
            ) : (
              <span>{lot.reservedBoxes ? 'Khả dụng · Giữ chỗ' : 'Khả dụng'}</span>
            ),
        },
      ];
    }, [isSales, oddLotThreshold]);

    return (
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-semibold m-0 text-sm">
              {isSales ? 'Tồn Kho Theo Lô & Tone Màu (Tư Vấn Bán Hàng)' : 'Tồn kho theo lô và vị trí'}
            </h3>
            {isSales && (
              <span className="text-[11px] text-text-muted mt-0.5 block">
                Sắp xếp theo SL khả dụng giảm dần • Ưu tiên tư vấn lô cùng tone đủ cho toàn bộ diện tích công trình
              </span>
            )}
          </div>
          <SearchFilterInput
            className="max-w-full"
            value={query}
            onChange={setQuery}
            placeholder={isSales ? 'Tìm mã lô hoặc tone màu...' : 'Tìm lô, tone hoặc vị trí'}
            hasActiveFilter={warehouseFilter !== 'all'}
            onOpenFilter={() => {
              setDraftWarehouse(warehouseFilter);
              setOpen(true);
            }}
          />
        </div>

        <div className="my-6 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="text-text-muted">Tổng tồn khả dụng</span>
            <p className="font-semibold text-brand">{quantity(totals.available, totals.availableSqm)}</p>
          </div>
          <div>
            <span className="text-text-muted">Tổng tồn giữ chỗ</span>
            <p className="font-semibold">{quantity(totals.reserved, totals.reservedSqm)}</p>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {query && (
            <Tag closable onClose={() => setQuery('')}>
              Tìm: {query}
            </Tag>
          )}
          {warehouseFilter !== 'all' && (
            <Tag closable onClose={() => onWarehouseFilterChange('all')}>
              Kho: {warehouseFilter}
            </Tag>
          )}
        </div>

        <Table
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <EmptyState description="Không có tồn kho phù hợp" /> }}
        />

        <AdvancedSearchDrawer
          open={open}
          onClose={() => setOpen(false)}
          onApply={() => onWarehouseFilterChange(draftWarehouse)}
          onReset={() => {
            setDraftWarehouse('all');
            onWarehouseFilterChange('all');
          }}
        >
          <Form layout="vertical">
            <Form.Item label="Kho">
              <Select
                options={warehouseOptions}
                value={draftWarehouse}
                onChange={setDraftWarehouse}
              />
            </Form.Item>
          </Form>
        </AdvancedSearchDrawer>
      </Card>
    );
  },
);

ProductLotsTab.displayName = 'ProductLotsTab';
