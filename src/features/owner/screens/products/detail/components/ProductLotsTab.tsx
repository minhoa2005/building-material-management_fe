import { memo, useMemo, useState } from 'react';
import { AdvancedSearchDrawer, Card, EmptyState, Form, SearchFilterInput, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TileLot } from '@features/owner/ownerTypes';

export interface ProductLotsTabProps {
  lots: TileLot[];
  warehouseFilter: string;
  onWarehouseFilterChange: (val: string) => void;
}

const sqmPerBox = (lot: TileLot) => lot.sqmPerBox ?? (lot.remainingBoxes ? lot.remainingSqm / lot.remainingBoxes : 0);
const availableBoxes = (lot: TileLot) => lot.qualityStatus === 'quarantine' ? 0 : Math.max(0, lot.remainingBoxes - (lot.reservedBoxes ?? 0));
const quantity = (boxes: number, sqm: number) => `${boxes.toLocaleString('vi-VN')} hộp · ${sqm.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;

export const ProductLotsTab = memo(({ lots, warehouseFilter, onWarehouseFilterChange }: ProductLotsTabProps) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState(warehouseFilter);
  const warehouseOptions = useMemo(() => [{ value: 'all', label: 'Tất cả các kho' }, ...[...new Set(lots.map((lot) => lot.warehouseName))].map((name) => ({ value: name, label: name }))], [lots]);
  const filtered = useMemo(() => lots.filter((lot) =>
    (warehouseFilter === 'all' || lot.warehouseName === warehouseFilter)
    && `${lot.lotNumber} ${lot.colorTone} ${lot.calibre} ${lot.locationName}`.toLowerCase().includes(query.toLowerCase()),
  ), [lots, query, warehouseFilter]);
  const totals = filtered.reduce((sum, lot) => ({
    available: sum.available + availableBoxes(lot),
    availableSqm: sum.availableSqm + availableBoxes(lot) * sqmPerBox(lot),
    reserved: sum.reserved + (lot.reservedBoxes ?? 0),
    reservedSqm: sum.reservedSqm + (lot.reservedBoxes ?? 0) * sqmPerBox(lot),
  }), { available: 0, availableSqm: 0, reserved: 0, reservedSqm: 0 });
  const columns: ColumnsType<TileLot> = useMemo(() => [
    { title: 'Lô', dataIndex: 'lotNumber', key: 'lot', width: 180 },
    { title: 'Tone · Cỡ', key: 'tone', width: 200, render: (_, lot) => <span>{lot.colorTone}<br />{lot.calibre}</span> },
    { title: 'Kho', dataIndex: 'warehouseName', key: 'warehouse', width: 170 },
    { title: 'Vị trí', dataIndex: 'locationName', key: 'location', width: 130 },
    { title: 'Khả dụng', key: 'available', width: 180, render: (_, lot) => quantity(availableBoxes(lot), availableBoxes(lot) * sqmPerBox(lot)) },
    { title: 'Giữ chỗ', key: 'reserved', width: 180, render: (_, lot) => quantity(lot.reservedBoxes ?? 0, (lot.reservedBoxes ?? 0) * sqmPerBox(lot)) },
    { title: 'Trạng thái', key: 'status', width: 190, render: (_, lot) => lot.qualityStatus === 'quarantine' ? <span className="text-status-error">Chờ xử lý · {quantity(lot.remainingBoxes, lot.remainingSqm)}</span> : <span>{lot.reservedBoxes ? 'Khả dụng · Giữ chỗ' : 'Khả dụng'}</span> },
  ], []);

  return <Card>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="font-semibold">Tồn kho theo lô và vị trí</h3>
      <SearchFilterInput className="max-w-full" value={query} onChange={setQuery} placeholder="Tìm lô, tone hoặc vị trí" hasActiveFilter={warehouseFilter !== 'all'} onOpenFilter={() => { setDraftWarehouse(warehouseFilter); setOpen(true); }} />
    </div>
    <div className="my-6 grid gap-4 sm:grid-cols-2">
      <div><span className="text-text-muted">Khả dụng</span><p className="font-semibold text-brand">{quantity(totals.available, totals.availableSqm)}</p></div>
      <div><span className="text-text-muted">Giữ chỗ</span><p className="font-semibold">{quantity(totals.reserved, totals.reservedSqm)}</p></div>
    </div>
    <div className="mb-4 flex flex-wrap gap-2">
      {query && <Tag closable onClose={() => setQuery('')}>Tìm: {query}</Tag>}
      {warehouseFilter !== 'all' && <Tag closable onClose={() => onWarehouseFilterChange('all')}>Kho: {warehouseFilter}</Tag>}
    </div>
    <Table columns={columns} dataSource={filtered} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} locale={{ emptyText: <EmptyState description="Không có tồn kho phù hợp" /> }} />
    <AdvancedSearchDrawer open={open} onClose={() => setOpen(false)} onApply={() => onWarehouseFilterChange(draftWarehouse)} onReset={() => { setDraftWarehouse('all'); onWarehouseFilterChange('all'); }}>
      <Form layout="vertical"><Form.Item label="Kho"><Select options={warehouseOptions} value={draftWarehouse} onChange={setDraftWarehouse} /></Form.Item></Form>
    </AdvancedSearchDrawer>
  </Card>;
});

ProductLotsTab.displayName = 'ProductLotsTab';
