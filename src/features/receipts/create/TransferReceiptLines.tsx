import { FieldError } from '@shared/components/FieldError';
import { CartonQtyField } from '@shared/components/CartonQtyInput';
import { useState } from 'react';
import { DeleteOutlined, DownOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Table } from '@shared/ui';
import { formatCartons, joinCartons } from '@shared/components';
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
export type TransferGood = { quantity: string; invalidQuantity?: boolean; locationId?: string };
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

type GoodErrors = Partial<Record<'quantity' | 'location', string>>;
type DamageErrors = Partial<Record<'product' | 'lot' | 'quantity' | 'location' | 'note', string>>;
export type TransferErrors = {
  good: Record<string, GoodErrors>;
  damage: Record<string, DamageErrors>;
  selection?: string;
};

/** Validates each entry before allocating good and damaged quantities to dispatch lines. */
export function transferReceiptLines(
  groups: TransferGroup[], good: Record<string, TransferGood>, damage: DamageRow[], locations: WarehouseLocationOption[],
): { lines: TransferReceiptLine[] } | { errors: TransferErrors } {
  const errors: TransferErrors = { good: {}, damage: {} };
  const goodUnitsByKey = new Map<string, bigint>();
  const damageUnitsByKey = new Map<string, bigint>();
  const totalByGroup = new Map<string, bigint>();
  const add = (key: string, units: bigint) => totalByGroup.set(key, (totalByGroup.get(key) ?? 0n) + units);

  for (const group of groups) {
    const entry = good[group.key] ?? { quantity: group.remaining };
    const units = entry.quantity.trim() ? quantityUnits(entry.quantity.trim()) : 0n;
    const fields: GoodErrors = {};
    if (units === undefined || entry.invalidQuantity) fields.quantity = 'Số lượng nhận không hợp lệ.';
    else {
      goodUnitsByKey.set(group.key, units);
      add(group.key, units);
      if (units > 0n && !locations.some((loc) => loc.id === entry.locationId && loc.kind === 'RECEIVING'))
        fields.location = 'Chọn vị trí nhận hàng.';
    }
    if (Object.keys(fields).length) errors.good[group.key] = fields;
  }

  for (const row of damage) {
    const group = groups.find((item) => item.key === row.groupKey && item.productId === row.productId);
    const fields: DamageErrors = {};
    if (!row.productId || !groups.some((item) => item.productId === row.productId)) fields.product = 'Chọn mặt hàng hư hỏng.';
    if (!group) fields.lot = 'Chọn lô hàng hư hỏng.';
    const units = quantityUnits(damageQty(row, group));
    if (!row.amount.trim() || (group && !units)) fields.quantity = 'Số lượng hư hỏng phải lớn hơn 0 và đúng đơn vị.';
    if (group && units) {
      damageUnitsByKey.set(row.key, units);
      add(group.key, units);
    }
    if (!locations.some((loc) => loc.id === row.locationId && loc.kind === 'QUARANTINE')) fields.location = 'Chọn vị trí cách ly.';
    if (row.note.trim().length > 1000) fields.note = 'Ghi chú tối đa 1.000 ký tự.';
    if (Object.keys(fields).length) errors.damage[row.key] = fields;
  }

  for (const group of groups) {
    if ((totalByGroup.get(group.key) ?? 0n) > (quantityUnits(group.remaining) ?? 0n)) {
      const error = 'Tổng số lượng tốt và hư hỏng vượt số còn được nhập.';
      errors.good[group.key] = { ...errors.good[group.key], quantity: errors.good[group.key]?.quantity ?? error };
      for (const row of damage.filter((item) => item.groupKey === group.key && damageUnitsByKey.has(item.key)))
        errors.damage[row.key] = { ...errors.damage[row.key], quantity: error };
    }
  }
  if (Object.keys(errors.good).length || Object.keys(errors.damage).length) return { errors };
  if (![...totalByGroup.values()].some((units) => units > 0n)) {
    errors.selection = 'Nhập số lượng nhận cho ít nhất một dòng.';
    return { errors };
  }

  const lines: TransferReceiptLine[] = [];
  for (const group of groups) {
    const entry = good[group.key] ?? { quantity: group.remaining };
    const capacity = group.lines.map(line => quantityUnits(line.remaining) ?? 0n);
    const take = (units: bigint, make: (id: string, qty: string) => TransferReceiptLine) => {
      let left = units;
      group.lines.forEach((line, index) => {
        const part = left < capacity[index] ? left : capacity[index];
        if (part <= 0n) return;
        capacity[index] -= part;
        left -= part;
        lines.push(make(line.id, fromUnits(part)));
      });
    };
    take(goodUnitsByKey.get(group.key) ?? 0n, (id, qtyBase) =>
      ({ dispatchLineId: id, qtyBase, qualityCode: 'GOOD', locationId: entry.locationId! }));
    for (const row of damage.filter(item => item.groupKey === group.key)) {
      take(damageUnitsByKey.get(row.key) ?? 0n, (id, qtyBase) => ({
        dispatchLineId: id, qtyBase, qualityCode: 'DAMAGED', locationId: row.locationId!,
        damageReason: row.note.trim() || DEFAULT_DAMAGE_REASON,
      }));
    }
  }
  return { lines };
}

export function TransferGoodsTable({ groups, good, locations, disabled, errors, onChange }: {
  groups: TransferGroup[]; good: Record<string, TransferGood>; locations: WarehouseLocationOption[]; disabled: boolean;
  errors?: TransferErrors["good"];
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
      <FieldError error={errors?.[group.key]?.quantity} compact>{(aria) => <CartonQtyField {...aria} label={`SL nhận ${group.productName}`} perCarton={group.perPackage} baseUnit={group.unit} cartonOnly disabled={disabled}
        value={entry(group).quantity} onChange={(quantity, invalidQuantity) => onChange(group.key, { ...entry(group), quantity, invalidQuantity })} />}</FieldError> },
    { title: 'Vị trí nhận hàng', render: (_, group) =>
      <FieldError error={errors?.[group.key]?.location} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí nhận" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled}
        value={entry(group).locationId} options={locations.filter(loc => loc.kind === 'RECEIVING').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
        onChange={locationId => onChange(group.key, { ...entry(group), locationId })} />}</FieldError> },
  ];
  return <Table<TransferGroup> rowKey="key" dataSource={groups} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />;
}

export function TransferDamageSection({ groups, rows, locations, disabled, errors, onChange }: {
  groups: TransferGroup[]; rows: DamageRow[]; locations: WarehouseLocationOption[]; disabled: boolean;
  errors?: TransferErrors["damage"];
  onChange: (rows: DamageRow[]) => void;
}) {
  const [open, setOpen] = useState(rows.length > 0);
  const products = [...new Map(groups.map(group => [group.productId, group.productName])).entries()];
  const lotsOf = (productId?: string) => groups.filter(group => group.productId === productId);
  const update = (key: string, patch: Partial<DamageRow>) => onChange(rows.map(row => (row.key === key ? { ...row, ...patch } : row)));
  const add = () => { setOpen(true); onChange([...rows, { key: crypto.randomUUID(), amount: '', unit: 'CARTON', note: '' }]); };
  const columns: ColumnsType<DamageRow> = [
    { title: 'Mặt hàng', render: (_, row) =>
      <FieldError error={errors?.[row.key]?.product} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Mặt hàng hư hỏng" className="min-w-48" placeholder="Tìm mặt hàng" disabled={disabled} value={row.productId}
        showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
        options={products.map(([value, label]) => ({ value, label }))}
        onChange={productId => {
          const lots = lotsOf(productId);
          // A product with a single lot fills the lot automatically.
          update(row.key, { productId, groupKey: lots.length === 1 ? lots[0].key : undefined, unit: lots[0]?.perPackage ? row.unit : 'PIECE' });
        }} />}</FieldError> },
    { title: 'Lô', render: (_, row) =>
      <FieldError error={errors?.[row.key]?.lot} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Lô hư hỏng" className="min-w-40" placeholder="Chọn lô" disabled={disabled || !row.productId} value={row.groupKey}
        showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
        options={lotsOf(row.productId).map(group => ({ value: group.key, label: group.lot }))}
        onChange={groupKey => update(row.key, { groupKey })} />}</FieldError> },
    { title: 'Số lượng', render: (_, row) => {
      const group = groups.find(item => item.key === row.groupKey);
      return <div className="flex items-center gap-2">
        <FieldError error={errors?.[row.key]?.quantity} compact>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="SL hư hỏng" inputMode="decimal" size="small" className="w-24 text-right tabular-nums" disabled={disabled}
          value={row.amount} onChange={e => update(row.key, { amount: e.target.value })} />}</FieldError>
        <Select aria-label="Đơn vị hư hỏng" size="small" className="w-24" disabled={disabled} value={row.unit}
          options={[{ value: 'CARTON', label: 'Thùng', disabled: Boolean(group) && !group?.perPackage }, { value: 'PIECE', label: group?.unit ?? 'Viên' }]}
          onChange={unit => update(row.key, { unit })} />
      </div>;
    } },
    { title: 'Vị trí cách ly', render: (_, row) =>
      <FieldError error={errors?.[row.key]?.location} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí cách ly" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled} value={row.locationId}
        options={locations.filter(loc => loc.kind === 'QUARANTINE').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
        onChange={locationId => update(row.key, { locationId })} />}</FieldError> },
    { title: 'Ghi chú', render: (_, row) =>
      <FieldError error={errors?.[row.key]?.note} compact>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Ghi chú hư hỏng" className="min-w-40" maxLength={1000} disabled={disabled} value={row.note}
        onChange={e => update(row.key, { note: e.target.value })} />}</FieldError> },
    { title: '', width: 48, render: (_, row) =>
      <Button variant="ghost" size="sm" aria-label="Xóa dòng hư hỏng" disabled={disabled} leftIcon={<DeleteOutlined />}
        onClick={() => onChange(rows.filter(item => item.key !== row.key))} /> },
  ];
  return <Card title={<button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
      className="flex items-center gap-2 border-0 bg-transparent p-0 text-left font-semibold text-text-main cursor-pointer">
      {open ? <DownOutlined aria-hidden /> : <RightOutlined aria-hidden />}Hàng hư hỏng{rows.length ? ` (${rows.length})` : ''}
    </button>}
    extra={<Button variant="outline" size="sm" leftIcon={<PlusOutlined />} disabled={disabled} onClick={add}>Thêm dòng hư hỏng</Button>}>
    {(open || (errors && Object.keys(errors).length > 0)) && (rows.length
      ? <Table<DamageRow> rowKey="key" dataSource={rows} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />
      : <p className="m-0 text-sm text-text-secondary">Chưa có hàng hư hỏng. Bấm "Thêm dòng hư hỏng" nếu có hàng vỡ, móp khi nhận.</p>)}
  </Card>;
}
