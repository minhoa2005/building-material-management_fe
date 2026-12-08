import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useUnitName } from '@shared/lib/useUnitName';
import { FieldError } from '@shared/components/FieldError';
import { CartonQtyField } from '@shared/components/CartonQtyInput';
import { useState } from 'react';
import { DeleteOutlined, DownOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select, Table } from '@shared/ui';
import { useIsMobile } from '@shared/hooks';
import { formatCartons } from '@shared/components';
import type { ColumnsType } from '@shared/ui/Table';
import type { WarehouseLocationOption } from '@shared/api/warehouseLocationsApi';
import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import { isDocumentDecimal, readDocumentDecimal } from '@shared/lib/unitQuantity';
import type { DispatchReceiptSource } from '@features/transfers/live/api';
import type {
  DamageRow,
  TransferErrors,
  TransferGood,
  TransferGroup,
  TransferReceiptLine,
} from '@shared/types/receipts/receipt-form.types';

const locationLabel = (loc: WarehouseLocationOption) => (loc.name ? `${loc.code}, ${loc.name}` : loc.code);
export const DEFAULT_DAMAGE_REASON = 'Hư hỏng khi nhận hàng điều chuyển';

export function transferGroups(source?: DispatchReceiptSource): TransferGroup[] {
  const groups = new Map<string, TransferGroup>();
  for (const item of source?.items ?? []) {
    const available = source?.receivableLines?.find(line => line.lineId === item._id);
    if (!available || !exactOrZero(available.remainingQtyBase).gt(0)) continue;
    const key = `${item.productId}:${item.lotId ?? ''}`;
    const group = groups.get(key) ?? {
      key, productId: item.productId, productName: item.productNameSnapshot ?? item.productId,
      lot: item.lotLabel ?? item.lotLabelSnapshot ?? '—', unit: item.baseUnitSnapshot ?? '', perPackage: item.piecesPerCarton,
      wholeBaseUnits: item.wholeBaseUnits, lines: [], remaining: '0',
    };
    group.lines.push({ id: item._id, remaining: available.remainingQtyBase });
    group.remaining = exactOrZero(group.remaining).plus(available.remainingQtyBase).toFixed();
    groups.set(key, group);
  }
  return [...groups.values()];
}

const optionalQuantity = { allowZero: true, optional: true };

function readingGood(entry: TransferGood, group: TransferGroup) {
  const result = readDocumentDecimal(entry.quantity, { ...optionalQuantity, whole: group.wholeBaseUnits });
  return { ...result, error: result.error ?? (entry.invalidQuantity ? 'Số lượng nhận không hợp lệ.' : undefined) };
}

function readingDamage(row: DamageRow, group?: TransferGroup, cartonLabel?: string) {
  const carton = row.unit === 'CARTON';
  const parsed = readDocumentDecimal(row.amount, { ...optionalQuantity, whole: carton || group?.wholeBaseUnits });
  if (!parsed.value?.gt(0) || !group || !carton) return parsed;
  const factor = exactOrZero(group.perPackage);
  if (!factor.gt(0)) {
    return { error: cartonLabel ? `Thiếu quy cách ${cartonLabel.toLocaleLowerCase('vi-VN')}.` : 'Thiếu quy cách đóng gói.' };
  }
  const value = parsed.value.mul(factor);
  if (!isDocumentDecimal(value) || (group.wholeBaseUnits && !value.isInteger())) {
    return { error: 'Số lượng hư hỏng sau quy đổi không hợp lệ.' };
  }
  return { value };
}

/** Damaged quantity in base units from the chosen unit. */
export function damageQty(row: DamageRow, group?: TransferGroup): string {
  return group ? readingDamage(row, group).value?.toFixed() ?? '' : '';
}

/** Validates each entry before allocating good and damaged quantities to dispatch lines. */
export function transferReceiptLines(
  groups: TransferGroup[], good: Record<string, TransferGood>, damage: DamageRow[], locations: WarehouseLocationOption[],
): { lines: TransferReceiptLine[] } | { errors: TransferErrors } {
  const errors: TransferErrors = { good: {}, damage: {} };
  const goodUnitsByKey = new Map<string, InstanceType<typeof ExactDecimal>>();
  const damageUnitsByKey = new Map<string, InstanceType<typeof ExactDecimal>>();
  const totalByGroup = new Map<string, InstanceType<typeof ExactDecimal>>();
  const add = (key: string, units: InstanceType<typeof ExactDecimal>) =>
    totalByGroup.set(key, (totalByGroup.get(key) ?? new ExactDecimal(0)).plus(units));

  for (const [key, entry] of Object.entries(good)) {
    if (!groups.some(group => group.key === key) && (entry.invalidQuantity || (entry.quantity.trim() &&
      readDocumentDecimal(entry.quantity, optionalQuantity).value?.isZero() !== true))) {
      errors.selection = 'Dòng đã nhập số lượng không còn được nhận từ phiếu xuất.';
    }
  }
  for (const group of groups) {
    const entry = good[group.key] ?? { quantity: group.remaining };
    const { value, error } = readingGood(entry, group);
    const fields: TransferErrors['good'][string] = {};
    if (error) fields.quantity = error;
    else if (value?.gt(0)) {
      goodUnitsByKey.set(group.key, value);
      add(group.key, value);
      if (!locations.some(loc => loc.id === entry.locationId && loc.kind === 'RECEIVING'))
        fields.location = 'Chọn vị trí nhận hàng.';
    }
    if (Object.keys(fields).length) errors.good[group.key] = fields;
  }

  for (const row of damage) {
    const group = groups.find(item => item.key === row.groupKey && item.productId === row.productId);
    const { value, error } = readingDamage(row, group);
    if (!error && !value?.gt(0)) continue;
    const fields: TransferErrors['damage'][string] = {};
    if (!row.productId || !groups.some(item => item.productId === row.productId)) fields.product = 'Chọn mặt hàng hư hỏng.';
    if (!group) fields.lot = 'Chọn lô hàng hư hỏng.';
    if (error) fields.quantity = error;
    if (group && value) {
      damageUnitsByKey.set(row.key, value);
      add(group.key, value);
    }
    if (!locations.some(loc => loc.id === row.locationId && loc.kind === 'QUARANTINE')) fields.location = 'Chọn vị trí cách ly.';
    if (row.note.trim().length > 1000) fields.note = 'Ghi chú tối đa 1.000 ký tự.';
    if (Object.keys(fields).length) errors.damage[row.key] = fields;
  }

  for (const group of groups) {
    if (totalByGroup.get(group.key)?.gt(group.remaining)) {
      const error = 'Tổng số lượng tốt và hư hỏng vượt số còn được nhập.';
      errors.good[group.key] = { ...errors.good[group.key], quantity: errors.good[group.key]?.quantity ?? error };
      for (const row of damage.filter(item => item.groupKey === group.key && damageUnitsByKey.has(item.key)))
        errors.damage[row.key] = { ...errors.damage[row.key], quantity: error };
    }
  }
  if (errors.selection || Object.keys(errors.good).length || Object.keys(errors.damage).length) return { errors };
  if (!totalByGroup.size) {
    errors.selection = 'Nhập số lượng nhận cho ít nhất một dòng.';
    return { errors };
  }

  const lines: TransferReceiptLine[] = [];
  for (const group of groups) {
    const entry = good[group.key];
    const capacity = group.lines.map(line => exactOrZero(line.remaining));
    const take = (units: InstanceType<typeof ExactDecimal> | undefined, make: (id: string, qty: string) => TransferReceiptLine) => {
      if (!units) return true;
      let left = units;
      for (const [index, line] of group.lines.entries()) {
        const part = ExactDecimal.min(left, capacity[index]);
        if (!part.gt(0)) continue;
        if (!isDocumentDecimal(part) || (group.wholeBaseUnits && !part.isInteger())) return false;
        capacity[index] = capacity[index].minus(part);
        left = left.minus(part);
        lines.push(make(line.id, part.toFixed()));
        if (left.isZero()) return true;
      }
      return false;
    };
    if (!take(goodUnitsByKey.get(group.key), (id, qtyBase) =>
      ({ dispatchLineId: id, qtyBase, qualityCode: 'GOOD', locationId: entry.locationId! }))) {
      errors.good[group.key] = { quantity: 'Số lượng phân bổ về dòng xuất không hợp lệ.' };
      return { errors };
    }
    for (const row of damage.filter(item => item.groupKey === group.key)) {
      if (!take(damageUnitsByKey.get(row.key), (id, qtyBase) => ({
        dispatchLineId: id, qtyBase, qualityCode: 'DAMAGED', locationId: row.locationId!,
        damageReason: row.note.trim() || DEFAULT_DAMAGE_REASON,
      }))) {
        errors.damage[row.key] = { quantity: 'Số lượng phân bổ về dòng xuất không hợp lệ.' };
        return { errors };
      }
    }
  }
  if (lines.length > 100) return { errors: { ...errors, selection: 'Tối đa 100 dòng sau khi phân bổ về dòng xuất.' } };
  return { lines };
}

export function TransferGoodsTable({ groups, good, locations, disabled, errors, onChange }: {
  groups: TransferGroup[]; good: Record<string, TransferGood>; locations: WarehouseLocationOption[]; disabled: boolean;
  errors?: TransferErrors["good"];
  onChange: (key: string, next: TransferGood) => void;
}) {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const { code: packagingCode } = usePackagingUnit();
  const cartonLabel = packagingCode ? unitName(packagingCode) : '';

  const entry = (group: TransferGroup) => good[group.key] ?? { quantity: group.remaining };
  const columns: ColumnsType<TransferGroup> = [
    { title: 'Mặt hàng', dataIndex: 'productName' },
    { title: 'Lô', dataIndex: 'lot' },
    { title: 'Đơn vị', render: (_, group) => (group.perPackage && cartonLabel ? cartonLabel : unitName(group.unit) || '—') },
    { title: 'Còn được nhập', align: 'right', render: (_, group) =>
      <span className="tabular-nums">{formatCartons(group.remaining, group.perPackage, unitName(group.unit), cartonLabel)}</span> },
    { title: 'SL nhận', align: 'right', render: (_, group) => {
      const current = entry(group);
      const quantityError = errors?.[group.key]?.quantity ?? (current.quantityTouched ? readingGood(current, group).error : undefined);
      return <FieldError error={quantityError} compact>{(aria) => <CartonQtyField {...aria} label={`SL nhận ${group.productName}`} perCarton={group.perPackage} baseUnit={unitName(group.unit)} cartonUnit={cartonLabel} cartonOnly disabled={disabled}
        documentQuantity={{ whole: group.wholeBaseUnits }} value={current.quantity}
        onQuantityBlur={() => onChange(group.key, { ...current, quantityTouched: Boolean(readingGood(current, group).error) })}
        onChange={(quantity, invalidQuantity) => {
          const next = { ...current, quantity, invalidQuantity };
          onChange(group.key, { ...next, quantityTouched: Boolean(quantityError && readingGood(next, group).error) });
        }} />}</FieldError>;
    } },
    { title: 'Vị trí nhận hàng', render: (_, group) =>
      <FieldError error={errors?.[group.key]?.location} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí nhận" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled}
        value={entry(group).locationId} options={locations.filter(loc => loc.kind === 'RECEIVING').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
        onChange={locationId => onChange(group.key, { ...entry(group), locationId })} />}</FieldError> },
  ];
  if (isMobile) {
    return (
      <div className="space-y-4">
        {groups.map((group) => {
          const current = entry(group);
          const quantityError = errors?.[group.key]?.quantity ?? (current.quantityTouched ? readingGood(current, group).error : undefined);
          return (
            <article key={group.key} className="rounded-lg border border-border-divider bg-bg-card p-3 space-y-3">
              <div className="font-semibold text-(length:--font-size-md) text-text-main break-words">{group.productName}</div>
              <dl className="m-0 grid grid-cols-2 gap-3 text-(length:--font-size-sm)">
                <div>
                  <dt className="text-text-secondary">Lô</dt>
                  <dd className="m-0 font-medium text-text-main break-words">{group.lot}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-text-secondary">Còn được nhập</dt>
                  <dd className="m-0 font-semibold tabular-nums text-brand">{formatCartons(group.remaining, group.perPackage, unitName(group.unit), cartonLabel)}</dd>
                </div>
              </dl>
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">SL nhận</div>
                <FieldError error={quantityError}>{(aria) => <CartonQtyField {...aria} label={`SL nhận ${group.productName}`} perCarton={group.perPackage} baseUnit={unitName(group.unit)} cartonUnit={cartonLabel} cartonOnly disabled={disabled}
                  size="middle" fullWidth documentQuantity={{ whole: group.wholeBaseUnits }} value={current.quantity}
                  onQuantityBlur={() => onChange(group.key, { ...current, quantityTouched: Boolean(readingGood(current, group).error) })}
                  onChange={(quantity, invalidQuantity) => {
                    const next = { ...current, quantity, invalidQuantity };
                    onChange(group.key, { ...next, quantityTouched: Boolean(quantityError && readingGood(next, group).error) });
                  }} />}</FieldError>
              </div>
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Vị trí nhận hàng</div>
                <FieldError error={errors?.[group.key]?.location}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí nhận" className="w-full" placeholder="Chọn vị trí" disabled={disabled}
                  value={current.locationId} options={locations.filter(loc => loc.kind === 'RECEIVING').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
                  onChange={locationId => onChange(group.key, { ...current, locationId })} />}</FieldError>
              </div>
            </article>
          );
        })}
      </div>
    );
  }
  return <Table<TransferGroup> rowKey="key" dataSource={groups} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />;
}

export function TransferDamageSection({ groups, rows, locations, disabled, errors, onChange }: {
  groups: TransferGroup[]; rows: DamageRow[]; locations: WarehouseLocationOption[]; disabled: boolean;
  errors?: TransferErrors["damage"];
  onChange: (rows: DamageRow[]) => void;
}) {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const { code: packagingCode } = usePackagingUnit();
  const cartonLabel = packagingCode ? unitName(packagingCode) : '';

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
      const quantityError = errors?.[row.key]?.quantity ?? (row.quantityTouched ? readingDamage(row, group, cartonLabel).error : undefined);
      return <div className="flex items-center gap-2">
        <FieldError error={quantityError} compact>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="SL hư hỏng" inputMode="decimal" size="small" className="w-24 text-right tabular-nums" disabled={disabled}
          value={row.amount} onBlur={() => update(row.key, { quantityTouched: Boolean(readingDamage(row, group, cartonLabel).error) })}
          onChange={e => {
            const amount = e.target.value;
            update(row.key, { amount, quantityTouched: Boolean(quantityError && readingDamage({ ...row, amount }, group, cartonLabel).error) });
          }} />}</FieldError>
        <Select aria-label="Đơn vị hư hỏng" size="small" className="w-24" disabled={disabled} value={row.unit}
          options={[{ value: 'CARTON', label: cartonLabel || 'Đơn vị đóng gói', disabled: Boolean(group) && (!group?.perPackage || !cartonLabel) }, { value: 'PIECE', label: unitName(group?.unit) || 'Đơn vị gốc' }]}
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
      ? isMobile ? (
          <div className="space-y-4">
            {rows.map((row, idx) => {
              const group = groups.find(item => item.key === row.groupKey);
              const quantityError = errors?.[row.key]?.quantity ?? (row.quantityTouched ? readingDamage(row, group, cartonLabel).error : undefined);
              return (
                <article key={row.key} className="rounded-lg border border-border-divider bg-bg-card p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border-divider pb-2">
                    <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">Dòng hư hỏng #{idx + 1}</span>
                    <Button variant="danger-outline" aria-label="Xóa dòng hư hỏng" disabled={disabled} icon={<DeleteOutlined />}
                      onClick={() => onChange(rows.filter(item => item.key !== row.key))} />
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Mặt hàng</div>
                    <FieldError error={errors?.[row.key]?.product}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Mặt hàng hư hỏng" className="w-full" placeholder="Tìm mặt hàng" disabled={disabled} value={row.productId}
                      showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
                      options={products.map(([value, label]) => ({ value, label }))}
                      onChange={productId => {
                        const lots = lotsOf(productId);
                        update(row.key, { productId, groupKey: lots.length === 1 ? lots[0].key : undefined, unit: lots[0]?.perPackage ? row.unit : 'PIECE' });
                      }} />}</FieldError>
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Lô</div>
                    <FieldError error={errors?.[row.key]?.lot}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Lô hư hỏng" className="w-full" placeholder="Chọn lô" disabled={disabled || !row.productId} value={row.groupKey}
                      showSearch={{ filterOption: (input, option) => String(option?.label ?? '').toLocaleLowerCase('vi-VN').includes(input.toLocaleLowerCase('vi-VN')) }}
                      options={lotsOf(row.productId).map(group => ({ value: group.key, label: group.lot }))}
                      onChange={groupKey => update(row.key, { groupKey })} />}</FieldError>
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Số lượng</div>
                    <div className="grid grid-cols-2 gap-2">
                      <FieldError error={quantityError}>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="SL hư hỏng" inputMode="decimal" className="w-full text-right tabular-nums" disabled={disabled}
                        value={row.amount} onBlur={() => update(row.key, { quantityTouched: Boolean(readingDamage(row, group, cartonLabel).error) })}
                        onChange={e => {
                          const amount = e.target.value;
                          update(row.key, { amount, quantityTouched: Boolean(quantityError && readingDamage({ ...row, amount }, group, cartonLabel).error) });
                        }} />}</FieldError>
                      <Select aria-label="Đơn vị hư hỏng" className="w-full" disabled={disabled} value={row.unit}
                        options={[{ value: 'CARTON', label: cartonLabel || 'Đơn vị đóng gói', disabled: Boolean(group) && (!group?.perPackage || !cartonLabel) }, { value: 'PIECE', label: unitName(group?.unit) || 'Đơn vị gốc' }]}
                        onChange={unit => update(row.key, { unit })} />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Vị trí cách ly</div>
                    <FieldError error={errors?.[row.key]?.location}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí cách ly" className="w-full" placeholder="Chọn vị trí" disabled={disabled} value={row.locationId}
                      options={locations.filter(loc => loc.kind === 'QUARANTINE').map(loc => ({ value: loc.id, label: locationLabel(loc) }))}
                      onChange={locationId => update(row.key, { locationId })} />}</FieldError>
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Ghi chú</div>
                    <FieldError error={errors?.[row.key]?.note}>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Ghi chú hư hỏng" className="w-full" maxLength={1000} disabled={disabled} value={row.note}
                      onChange={e => update(row.key, { note: e.target.value })} />}</FieldError>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <Table<DamageRow> rowKey="key" dataSource={rows} columns={columns} pagination={false} scroll={{ x: 'max-content' }} />
      : <p className="m-0 text-sm text-text-secondary">Chưa có hàng hư hỏng. Bấm "Thêm dòng hư hỏng" nếu có hàng vỡ, móp khi nhận.</p>)}
  </Card>;
}
