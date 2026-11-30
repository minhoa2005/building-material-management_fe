import { Input, Select, Table } from '@shared/ui';
import { CartonQtyInput, formatCartons, ProductSpecificationCell } from '@shared/components';
import type { ColumnsType } from '@shared/ui/Table';
import type { WarehouseLocationOption } from '@shared/api/warehouseLocationsApi';
import { receiptPackagingOptions, type ReceiptPackaging } from '@features/return-workflows/quantity';
import type { GoodsReceiptKind, SourceQuality } from '../api/receiptsApi';

export type SourceKind = Exclude<GoodsReceiptKind, 'PURCHASE' | 'OTHER'>;
export type EligibleLine = {
  id: string; productName: string; productImageUrl?: string; productSku?: string; lot: string; unit?: string; whole?: boolean; perPackage?: string;
  variants: { quality: SourceQuality; remaining: string; packaging: ReceiptPackaging }[];
};
export type Entry = { quantity: string; quality: SourceQuality; locationId?: string; packaging: ReceiptPackaging; volume: string; damageReason: string };
export const initialEntry = (line: EligibleLine, blank = false): Entry => ({
  quantity: blank ? '' : line.variants[0].remaining, quality: line.variants[0].quality,
  packaging: line.variants[0].packaging, volume: '', damageReason: '',
});
export const damagedKey = (lineId: string) => `${lineId}:damaged`;
export const qualityLabels: Record<SourceQuality, string> = { GOOD: 'Đạt', DAMAGED: 'Hư hỏng', BLOCKED: 'Cách ly' };

export function allowedLocation(kind: SourceKind, quality: SourceQuality, location: WarehouseLocationOption) {
  if (quality !== 'GOOD') return location.kind === 'QUARANTINE';
  return location.kind === 'RECEIVING' || (kind !== 'TRANSFER' && location.kind === 'STORAGE');
}

export function SourceReceiptLinesGrid({ kind, rows, entries, onChange, locations, disabled }: {
  kind: SourceKind; rows: EligibleLine[]; entries: Record<string, Entry>; onChange: (id: string, next: Entry) => void;
  locations: WarehouseLocationOption[]; disabled: boolean;
}) {
  const entry = (row: EligibleLine) => entries[row.id] ?? initialEntry(row, kind === 'CUSTOMER_RETURN');
  // Transfers receive good and damaged pieces of the same dispatch line in one receipt: damaged is a second, optional entry.
  const damaged = (row: EligibleLine): Entry => entries[damagedKey(row.id)] ?? { ...initialEntry(row, true), quality: 'DAMAGED' };
  const columns: ColumnsType<EligibleLine> = [
    { title: 'Mặt hàng', render: (_, row) => kind === 'CUSTOMER_RETURN'
      ? <ProductSpecificationCell sku={row.productSku} name={row.productName} productImageUrl={row.productImageUrl} showThumbnail />
      : row.productName, width: kind === 'CUSTOMER_RETURN' ? 240 : undefined },
    { title: 'Số lô', dataIndex: 'lot', width: kind === 'CUSTOMER_RETURN' ? 115 : undefined },
    { title: 'Đơn vị cơ bản', render: (_, row) => row.unit || '—' },
    { title: 'Còn được nhập', align: 'right', render: (_, row) => <span className="tabular-nums">{formatCartons(row.variants.find(v => v.quality === entry(row).quality)?.remaining, row.perPackage, row.unit ?? 'Viên')}</span> },
    { title: 'SL nhận', align: 'right', render: (_, row) =>
      <div className="space-y-1">
        <CartonQtyInput label={`SL nhận ${row.productName}`} perCarton={row.perPackage} baseUnit={row.unit ?? '(thiếu ĐVT)'} disabled={disabled}
          value={entry(row).quantity} onChange={quantity => onChange(row.id, { ...entry(row), quantity })} />
        {kind === 'CUSTOMER_RETURN' && row.perPackage && row.unit && <div className="text-sm text-text-secondary">
          1 thùng = {row.perPackage} {row.unit.toLocaleLowerCase('vi-VN')}
        </div>}
      </div> },
    ...(kind === 'TRANSFER' ? [] : [{ title: 'Chất lượng', render: (_: unknown, row: EligibleLine) =>
      <Select aria-label="Chất lượng" className="w-32" value={entry(row).quality} disabled={disabled}
        options={row.variants.map(variant => ({ value: variant.quality, label: qualityLabels[variant.quality] }))}
        onChange={quality => {
          const variant = row.variants.find(variant => variant.quality === quality)!;
          onChange(row.id, { ...entry(row), quality, quantity: kind === 'CUSTOMER_RETURN' ? '' : variant.remaining, packaging: variant.packaging,
            locationId: undefined, volume: '', damageReason: '' });
        }} /> }]),
    { title: kind === 'TRANSFER' ? 'Vị trí nhận hàng tốt' : 'Vị trí nhận', render: (_, row) =>
      <Select aria-label="Vị trí nhận" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled}
        value={entry(row).locationId} options={locations.filter(loc => allowedLocation(kind, entry(row).quality, loc))
          .map(loc => ({ value: loc.id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
        onChange={locationId => onChange(row.id, { ...entry(row), locationId })} /> },
  ];
  if (kind === 'FAILED_DELIVERY') columns.push({
    title: 'Quy cách thực nhận', render: (_, row) => <div className="space-y-2">
      <Select aria-label="Quy cách thực nhận" className="w-36" disabled={disabled} value={entry(row).packaging}
        options={[...receiptPackagingOptions]} onChange={packaging => onChange(row.id, { ...entry(row), packaging })} />
      {entry(row).packaging !== 'SEALED' && <label className="grid gap-1">
        <span className="text-(length:--font-size-md)">Thể tích thực đo (m³, tùy chọn)</span>
        <Input placeholder="Để trống = tự ước tính theo lô" inputMode="decimal"
          className="min-w-56 text-right tabular-nums" disabled={disabled} value={entry(row).volume}
          onChange={e => onChange(row.id, { ...entry(row), volume: e.target.value })} />
      </label>}
    </div>,
  });
  if (kind === 'TRANSFER') columns.push(
    { title: 'SL hư hỏng (nếu có)', align: 'right', render: (_, row) =>
      <CartonQtyInput label={`SL hư hỏng ${row.productName}`} perCarton={row.perPackage} baseUnit={row.unit ?? '(thiếu ĐVT)'} disabled={disabled}
        value={damaged(row).quantity} onChange={quantity => onChange(damagedKey(row.id), { ...damaged(row), quantity })} /> },
    { title: 'Vị trí cách ly', render: (_, row) =>
      <Select aria-label="Vị trí cách ly" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled || !damaged(row).quantity}
        value={damaged(row).locationId} options={locations.filter(loc => allowedLocation(kind, 'DAMAGED', loc))
          .map(loc => ({ value: loc.id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
        onChange={locationId => onChange(damagedKey(row.id), { ...damaged(row), locationId })} /> },
    { title: 'Lý do hư hỏng', render: (_, row) => damaged(row).quantity
      ? <Input aria-label="Lý do hư hỏng" className="min-w-40" maxLength={2000} disabled={disabled} value={damaged(row).damageReason}
          onChange={e => onChange(damagedKey(row.id), { ...damaged(row), damageReason: e.target.value })} /> : '—' },
  );
  return <Table<EligibleLine> rowKey="id" dataSource={rows} columns={columns} pagination={false} scroll={{ x: kind === 'CUSTOMER_RETURN' ? 980 : 'max-content' }} />;
}
