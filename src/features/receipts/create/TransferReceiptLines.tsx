import { useState } from 'react';
import { DeleteOutlined, DownOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Table } from '@shared/ui';
import { CartonQtyInput, formatCartons, joinCartons } from '@shared/components';
import type { ColumnsType } from '@shared/ui/Table';
import type { WarehouseLocationOption } from '@shared/api/warehouseLocationsApi';
import { quantityUnits } from '@features/return-workflows/quantity';
import type { DispatchReceiptSource } from '@features/transfers/live/api';

// 30/11/2026: a transfer receipt shows one row per product and lot (dispatch lines from several bins are merged),
// quantities in cartons, and damaged goods in a separate expandable section.
export type TransferGroup = {
  key: string; productId: string; productName: string; lot: string; unit: string; perPackage?: string;
  lines: { id: string; remaining: string }[]; remaining: string;
};
export type TransferGood = { quantity: string; locationId?: string };
export type DamageUnit = 'CARTON' | 'PIECE';
export type DamageRow = { key: string; productId?: string; groupKey?: string; amount: string; unit: DamageUnit; locationId?: string; note: string };
export type TransferReceiptLine = { dispatchLineId: string; qtyBase: string; qualityCode: 'GOOD' | 'DAMAGED'; locationId: string; damageReason?: string };

const SCALE = 1_000_000n;
const fromUnits = (units: bigint) => {
  const fraction = (units % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
  return `${units / SCALE}${fraction ? `.${fraction}` : ''}`;
};
const locationLabel = (loc: WarehouseLocationOption) => (loc.name ? `${loc.code}, ${loc.name}` : loc.code);
export const DEFAULT_DAMAGE_REASON = 'Hư hỏng khi nhận hàng điều chuyển';

export function transferGroups(source?: DispatchReceiptSource): TransferGroup[] {
  const groups = new Map<string, TransferGroup>();
  for (const item of source?.items ?? []) {
    const available = source?.receivableLines?.find(line => line.lineId === item._id);
    if (!available || Number(available.remainingQtyBase) <= 0) continue;
    const key = `${item.productId}:${item.lotId ?? ''}`;
    const group = groups.get(key) ?? {
      key, productId: item.productId, productName: item.productNameSnapshot ?? item.productId,
      lot: item.lotLabel ?? item.lotLabelSnapshot ?? '—', unit: item.baseUnitSnapshot ?? 'Viên', perPackage: item.piecesPerCarton,
      lines: [], remaining: '0',
    };
    group.lines.push({ id: item._id, remaining: available.remainingQtyBase });
    group.remaining = fromUnits((quantityUnits(group.remaining) ?? 0n) + (quantityUnits(available.remainingQtyBase) ?? 0n));
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Damaged quantity in base units from the chosen unit; '' when invalid. */
export function damageQty(row: DamageRow, group?: TransferGroup): string {
  const amount = row.amount.trim();
  if (!amount || !group) return '';
  if (row.unit === 'CARTON') return /^\d+$/.test(amount) && group.perPackage ? joinCartons(amount, '', group.perPackage) : '';
  return quantityUnits(amount) === undefined ? '' : joinCartons('', amount, group.perPackage);
}

/** Validates the entries and splits each product/lot total across its dispatch lines (good first, then damaged). */
export function transferReceiptLines(groups: TransferGroup[], good: Record<string, TransferGood>, damage: DamageRow[]):
  { lines: TransferReceiptLine[] } | { error: string } {
  const lines: TransferReceiptLine[] = [];
  for (const group of groups) {
    const entry = good[group.key] ?? { quantity: group.remaining };
    const goodUnits = entry.quantity.trim() ? quantityUnits(entry.quantity.trim()) : 0n;
    if (goodUnits === undefined) return { error: `${group.productName}, Số lượng nhận không hợp lệ.` };
    if (goodUnits > 0n && !entry.locationId) return { error: `Chọn vị trí nhận cho ${group.productName}.` };
    const capacity = group.lines.map(line => quantityUnits(line.remaining) ?? 0n);
    const take = (units: bigint, make: (id: string, qty: string) => TransferReceiptLine) => {
      let left = units;
      group.lines.forEach((line, index) => {
        const part = left < capacity[index] ? left : capacity[index];
        if (part <= 0n) return;
        capacity[index] -= part; left -= part;
        lines.push(make(line.id, fromUnits(part)));
      });
      return left;
    };
    let left = take(goodUnits, (id, qtyBase) => ({ dispatchLineId: id, qtyBase, qualityCode: 'GOOD', locationId: entry.locationId! }));
    for (const row of damage.filter(row => row.groupKey === group.key)) {
      const qty = damageQty(row, group);
      const units = qty ? quantityUnits(qty) : undefined;
      if (!units) return { error: `${group.productName}, Số lượng hư hỏng không hợp lệ.` };
      if (!row.locationId) return { error: `Chọn vị trí cách ly cho ${group.productName}.` };
      left += take(units, (id, qtyBase) => ({ dispatchLineId: id, qtyBase, qualityCode: 'DAMAGED', locationId: row.locationId!,
        damageReason: row.note.trim() || DEFAULT_DAMAGE_REASON }));
    }
    if (left > 0n) return { error: `${group.productName}, Tổng số lượng tốt và hư hỏng vượt số còn được nhập.` };
  }
  for (const row of damage) {
    if (!row.productId) return { error: 'Chọn mặt hàng cho dòng hư hỏng.' };
    if (!row.groupKey) return { error: 'Chọn lô cho dòng hư hỏng.' };
  }
  if (!lines.length) return { error: 'Nhập số lượng nhận cho ít nhất một dòng.' };
  return { lines };
}

export function TransferGoodsTable({ groups, good, locations, disabled, onChange }: {
  groups: TransferGroup[]; good: Record<string, TransferGood>; locations: WarehouseLocationOption[]; disabled: boolean;
  onChange: (key: string, next: TransferGood) => void;
}) {
  const entry = (group: TransferGroup) => good[group.key] ?? { quantity: group.remaining };
  const columns: ColumnsType<TransferGroup> = [
    { title: 'Mặt hàng', dataIndex: 'productName' },
    { title: 'Lô', dataIndex: 'lot' },
    { title: 'Đơn vị', render: (_, group) => (group.perPackage ? 'Thùng' : group.unit) },
    { title: 'Còn được nhập', align: 'right', render: (_, group) =>
      <span className="tabular-nums">{formatCartons(group.remaining, group.perPackage, group.unit)}</span> },
    { title: 'SL nhận', align: 'right', render: (_, group) =>
      <CartonQtyInput label={`SL nhận ${group.productName}`} perCarton={group.perPackage} baseUnit={group.unit} cartonOnly disabled={disabled}
        value={entry(group).quantity} onChange={quantity => onChange(group.key, { ...entry(group), quantity })} /> },
    { title: 'Vị trí nhận hàng', render: (_, group) =>
      <Select aria-label="Vị trí nhận" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled}
        value={entry(group).locationId} options={locations.filter(loc => loc.kind === 'RECEIVING').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
        onChange={locationId => onChange(group.key, { ...entry(group), locationId })} /> },
  ];
  return <Table<TransferGroup> rowKey="key" dataSource={groups} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />;
}

export function TransferDamageSection({ groups, rows, locations, disabled, onChange }: {
  groups: TransferGroup[]; rows: DamageRow[]; locations: WarehouseLocationOption[]; disabled: boolean;
  onChange: (rows: DamageRow[]) => void;
}) {
  const [open, setOpen] = useState(rows.length > 0);
  const products = [...new Map(groups.map(group => [group.productId, group.productName])).entries()];
  const lotsOf = (productId?: string) => groups.filter(group => group.productId === productId);
  const update = (key: string, patch: Partial<DamageRow>) => onChange(rows.map(row => (row.key === key ? { ...row, ...patch } : row)));
  const add = () => { setOpen(true); onChange([...rows, { key: crypto.randomUUID(), amount: '', unit: 'CARTON', note: '' }]); };
  const columns: ColumnsType<DamageRow> = [
    { title: 'Mặt hàng', render: (_, row) =>
      <Select aria-label="Mặt hàng hư hỏng" className="min-w-48" placeholder="Tìm mặt hàng" disabled={disabled} value={row.productId}
        showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
        options={products.map(([value, label]) => ({ value, label }))}
        onChange={productId => {
          const lots = lotsOf(productId);
          // A product with a single lot fills the lot automatically.
          update(row.key, { productId, groupKey: lots.length === 1 ? lots[0].key : undefined, unit: lots[0]?.perPackage ? row.unit : 'PIECE' });
        }} /> },
    { title: 'Lô', render: (_, row) =>
      <Select aria-label="Lô hư hỏng" className="min-w-40" placeholder="Chọn lô" disabled={disabled || !row.productId} value={row.groupKey}
        showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
        options={lotsOf(row.productId).map(group => ({ value: group.key, label: group.lot }))}
        onChange={groupKey => update(row.key, { groupKey })} /> },
    { title: 'Số lượng', render: (_, row) => {
      const group = groups.find(item => item.key === row.groupKey);
      return <div className="flex items-center gap-2">
        <Input aria-label="SL hư hỏng" inputMode="decimal" size="small" className="w-24 text-right tabular-nums" disabled={disabled}
          value={row.amount} onChange={e => update(row.key, { amount: e.target.value })} />
        <Select aria-label="Đơn vị hư hỏng" size="small" className="w-24" disabled={disabled} value={row.unit}
          options={[{ value: 'CARTON', label: 'Thùng', disabled: Boolean(group) && !group?.perPackage }, { value: 'PIECE', label: group?.unit ?? 'Viên' }]}
          onChange={unit => update(row.key, { unit })} />
      </div>;
    } },
    { title: 'Vị trí cách ly', render: (_, row) =>
      <Select aria-label="Vị trí cách ly" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled} value={row.locationId}
        options={locations.filter(loc => loc.kind === 'QUARANTINE').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
        onChange={locationId => update(row.key, { locationId })} /> },
    { title: 'Ghi chú', render: (_, row) =>
      <Input aria-label="Ghi chú hư hỏng" className="min-w-40" maxLength={1000} disabled={disabled} value={row.note}
        onChange={e => update(row.key, { note: e.target.value })} /> },
    { title: '', width: 48, render: (_, row) =>
      <Button variant="ghost" size="sm" aria-label="Xóa dòng hư hỏng" disabled={disabled} leftIcon={<DeleteOutlined />}
        onClick={() => onChange(rows.filter(item => item.key !== row.key))} /> },
  ];
  return <Card title={<button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
      className="flex items-center gap-2 border-0 bg-transparent p-0 text-left font-semibold text-text-main cursor-pointer">
      {open ? <DownOutlined aria-hidden /> : <RightOutlined aria-hidden />}Hàng hư hỏng{rows.length ? ` (${rows.length})` : ''}
    </button>}
    extra={<Button variant="outline" size="sm" leftIcon={<PlusOutlined />} disabled={disabled} onClick={add}>Thêm dòng hư hỏng</Button>}>
    {open && (rows.length
      ? <Table<DamageRow> rowKey="key" dataSource={rows} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />
      : <p className="m-0 text-sm text-text-secondary">Chưa có hàng hư hỏng. Bấm "Thêm dòng hư hỏng" nếu có hàng vỡ, móp khi nhận.</p>)}
  </Card>;
}
