import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { FieldError } from '@shared/components/FieldError';
import { useUnitName } from '@shared/lib/useUnitName';
import { CartonQtyField } from '@shared/components/CartonQtyInput';
import { Input, Select, Table } from '@shared/ui';
import { useIsMobile } from '@shared/hooks';
import { formatCartons, ProductSpecificationCell } from '@shared/components';
import type { ColumnsType } from '@shared/ui/Table';
import type { WarehouseLocationOption } from '@shared/api/warehouseLocationsApi';
import { receiptPackagingOptions } from '@features/return-workflows/quantity';
import type { EligibleLine, Entry, SourceKind, SourceLineErrors } from '@shared/types/receipts/receipt-form.types';
import type { SourceQuality } from '@shared/types/receipts/receipt.types';

export const initialEntry = (line: EligibleLine, blank = false): Entry => ({
  quantity: blank ? '' : line.variants[0].remaining, quality: line.variants[0].quality,
  packaging: line.variants[0].packaging, volume: '', damageReason: '',
});
export const qualityLabels: Record<SourceQuality, string> = { GOOD: 'Đạt', DAMAGED: 'Hư hỏng', BLOCKED: 'Cách ly' };

export function allowedLocation(kind: SourceKind, quality: SourceQuality, location: WarehouseLocationOption) {
  if (quality !== 'GOOD') return location.kind === 'QUARANTINE';
  return location.kind === 'RECEIVING' || (kind !== 'TRANSFER' && location.kind === 'STORAGE');
}

export function SourceReceiptLinesGrid({ kind, rows, entries, onChange, locations, disabled, errors, onQuantityBlur }: {
  kind: SourceKind; rows: EligibleLine[]; entries: Record<string, Entry>; onChange: (id: string, next: Entry) => void;
  onQuantityBlur: (id: string) => void;
  locations: WarehouseLocationOption[]; disabled: boolean; errors?: Record<string, SourceLineErrors>;
}) {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const { name: packagingName } = usePackagingUnit();
  const baseName = (row: EligibleLine) => unitName(row.unit);
  const cartonName = (row: EligibleLine) => unitName(row.packageUnit) || (kind === 'CUSTOMER_RETURN' ? '' : packagingName);

  const entry = (row: EligibleLine) => entries[row.id] ?? initialEntry(row, kind === 'CUSTOMER_RETURN');
  const columns: ColumnsType<EligibleLine> = [
    { title: 'Mặt hàng', render: (_, row) => kind === 'CUSTOMER_RETURN'
      ? <ProductSpecificationCell sku={row.productSku} name={row.productName} productImageUrl={row.productImageUrl} showThumbnail />
      : row.productName, width: kind === 'CUSTOMER_RETURN' ? 240 : undefined },
    { title: 'Số lô', dataIndex: 'lot', width: kind === 'CUSTOMER_RETURN' ? 115 : undefined },
    { title: 'Đơn vị cơ bản', render: (_, row) => baseName(row) || '—' },
    { title: 'Còn được nhập', align: 'right', render: (_, row) => <span className="tabular-nums">{formatCartons(row.variants.find(v => v.quality === entry(row).quality)?.remaining, row.perPackage, baseName(row), cartonName(row))}</span> },
    { title: 'SL nhận', align: 'right', render: (_, row) =>
      <div className="space-y-1">
        <FieldError error={errors?.[row.id]?.quantity} compact>{(aria) => <CartonQtyField {...aria} label={`SL nhận ${row.productName}`} perCarton={cartonName(row) ? row.perPackage : undefined} baseUnit={baseName(row) || '(thiếu ĐVT)'} cartonUnit={cartonName(row)} disabled={disabled}
          documentQuantity={{ whole: row.whole }} onQuantityBlur={() => onQuantityBlur(row.id)} value={entry(row).quantity} onChange={(quantity, invalidQuantity) => onChange(row.id, { ...entry(row), quantity, invalidQuantity })} />}</FieldError>
        {kind === 'CUSTOMER_RETURN' && row.perPackage && row.unit && cartonName(row) && <div className="text-sm text-text-secondary">
          1 {cartonName(row).toLocaleLowerCase('vi-VN')} = {row.perPackage} {baseName(row).toLocaleLowerCase('vi-VN')}
        </div>}
      </div> },
    ...(kind === 'TRANSFER' ? [] : [{ title: 'Chất lượng', render: (_: unknown, row: EligibleLine) =>
      <FieldError error={errors?.[row.id]?.quality} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Chất lượng" className="w-32" value={entry(row).quality} disabled={disabled}
        options={row.variants.map(variant => ({ value: variant.quality, label: qualityLabels[variant.quality] }))}
        onChange={quality => {
          const variant = row.variants.find(variant => variant.quality === quality)!;
          onChange(row.id, { ...entry(row), quality, invalidQuantity: false, quantity: kind === 'CUSTOMER_RETURN' ? '' : variant.remaining, packaging: variant.packaging,
            locationId: undefined, volume: '', damageReason: '' });
        }} />}</FieldError> }]),
    { title: 'Vị trí nhận', render: (_, row) =>
      <FieldError error={errors?.[row.id]?.location} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí nhận" className="min-w-40" placeholder="Chọn vị trí" disabled={disabled}
        value={entry(row).locationId} options={locations.filter(loc => allowedLocation(kind, entry(row).quality, loc))
          .map(loc => ({ value: loc.id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
        onChange={locationId => onChange(row.id, { ...entry(row), locationId })} />}</FieldError> },
  ];
  if (kind === 'FAILED_DELIVERY') columns.push({
    title: 'Quy cách thực nhận', render: (_, row) => <div className="space-y-2">
      <FieldError error={errors?.[row.id]?.packaging} compact>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Quy cách thực nhận" className="w-36" disabled={disabled} value={entry(row).packaging}
        options={[...receiptPackagingOptions]} onChange={packaging => onChange(row.id, { ...entry(row), packaging })} />}</FieldError>
      {entry(row).packaging !== 'SEALED' && <div className="grid gap-1">
        <label htmlFor={`source-volume-${row.id}`} className="text-(length:--font-size-md)">Thể tích thực đo (m³, tùy chọn)</label>
        <FieldError error={errors?.[row.id]?.volume} compact>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} id={`source-volume-${row.id}`} placeholder="Để trống = tự ước tính theo lô" inputMode="decimal"
          className="min-w-56 text-right tabular-nums" disabled={disabled} value={entry(row).volume}
          onChange={e => onChange(row.id, { ...entry(row), volume: e.target.value })} />}</FieldError>
      </div>}
    </div>,
  });
  if (isMobile) {
    return (
      <div className="space-y-4">
        {rows.map((row) => {
          const current = entry(row);
          const remaining = row.variants.find(v => v.quality === current.quality)?.remaining;
          return (
            <article key={row.id} className="rounded-lg border border-border-divider bg-bg-card p-3 space-y-3">
              <div>
                {kind === 'CUSTOMER_RETURN' ? (
                  <ProductSpecificationCell sku={row.productSku} name={row.productName} productImageUrl={row.productImageUrl} showThumbnail />
                ) : (
                  <div className="font-semibold text-(length:--font-size-md) text-text-main break-words">{row.productName}</div>
                )}
              </div>
              <dl className="m-0 grid grid-cols-2 gap-3 text-(length:--font-size-sm)">
                <div>
                  <dt className="text-text-secondary">Số lô</dt>
                  <dd className="m-0 font-medium text-text-main break-words">{row.lot}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-text-secondary">Còn được nhập</dt>
                  <dd className="m-0 font-semibold tabular-nums text-brand">
                    {formatCartons(remaining, row.perPackage, baseName(row), cartonName(row))}
                  </dd>
                </div>
              </dl>
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">SL nhận</div>
                <FieldError error={errors?.[row.id]?.quantity}>{(aria) => <CartonQtyField {...aria} label={`SL nhận ${row.productName}`} perCarton={cartonName(row) ? row.perPackage : undefined} baseUnit={baseName(row) || '(thiếu ĐVT)'} cartonUnit={cartonName(row)} disabled={disabled}
                  size="middle" fullWidth documentQuantity={{ whole: row.whole }} onQuantityBlur={() => onQuantityBlur(row.id)} value={current.quantity} onChange={(quantity, invalidQuantity) => onChange(row.id, { ...current, quantity, invalidQuantity })} />}</FieldError>
                {kind === 'CUSTOMER_RETURN' && row.perPackage && row.unit && cartonName(row) && (
                  <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
                    1 {cartonName(row).toLocaleLowerCase('vi-VN')} = {row.perPackage} {baseName(row).toLocaleLowerCase('vi-VN')}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {kind !== 'TRANSFER' && (
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Chất lượng</div>
                    <FieldError error={errors?.[row.id]?.quality}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Chất lượng" className="w-full" value={current.quality} disabled={disabled}
                      options={row.variants.map(variant => ({ value: variant.quality, label: qualityLabels[variant.quality] }))}
                      onChange={quality => {
                        const variant = row.variants.find(variant => variant.quality === quality)!;
                        onChange(row.id, { ...current, quality, invalidQuantity: false, quantity: kind === 'CUSTOMER_RETURN' ? '' : variant.remaining, packaging: variant.packaging,
                          locationId: undefined, volume: '', damageReason: '' });
                      }} />}</FieldError>
                  </div>
                )}
                <div>
                  <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Vị trí nhận</div>
                  <FieldError error={errors?.[row.id]?.location}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Vị trí nhận" className="w-full" placeholder="Chọn vị trí" disabled={disabled}
                    value={current.locationId} options={locations.filter(loc => allowedLocation(kind, current.quality, loc))
                      .map(loc => ({ value: loc.id, label: loc.name ? `${loc.code}, ${loc.name}` : loc.code }))}
                    onChange={locationId => onChange(row.id, { ...current, locationId })} />}</FieldError>
                </div>
              </div>
              {kind === 'FAILED_DELIVERY' && (
                <div className="space-y-3 border-t border-border-divider pt-3">
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Quy cách thực nhận</div>
                    <FieldError error={errors?.[row.id]?.packaging}>{(aria) => <Select {...aria} status={aria["aria-invalid"] ? "error" : undefined} aria-label="Quy cách thực nhận" className="w-full" disabled={disabled} value={current.packaging}
                      options={[...receiptPackagingOptions]} onChange={packaging => onChange(row.id, { ...current, packaging })} />}</FieldError>
                  </div>
                  {current.packaging !== 'SEALED' && (
                    <div>
                      <label htmlFor={`source-volume-${row.id}`} className="mb-1 block text-(length:--font-size-sm) font-medium text-text-secondary">Thể tích thực đo (m³, tùy chọn)</label>
                      <FieldError error={errors?.[row.id]?.volume}>{(aria) => <Input {...aria} status={aria["aria-invalid"] ? "error" : undefined} id={`source-volume-${row.id}`} placeholder="Để trống = tự ước tính theo lô" inputMode="decimal"
                        className="w-full text-right tabular-nums" disabled={disabled} value={current.volume}
                        onChange={e => onChange(row.id, { ...current, volume: e.target.value })} />}</FieldError>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    );
  }
  return <Table<EligibleLine> rowKey="id" dataSource={rows} columns={columns} pagination={false} scroll={{ x: kind === 'CUSTOMER_RETURN' ? 980 : 'max-content' }} />;
}
