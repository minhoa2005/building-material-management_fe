import { lazy, Suspense, useState } from 'react';
import { EnvironmentOutlined, WarningOutlined } from '@ant-design/icons';
import { Button, Select, Tooltip } from '@shared/ui';
import { slotCapacity, fitsSlot, type ProductDimensions } from '@shared/lib/rackFit';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import type { TransferOptions } from './api';
import { loadHint, loadNote, PRIORITY_LABELS, UNAVAILABLE_REASONS, wholeCartonsText, type PickerAdvice, type PickerNote } from './putawayAllocation';

const SlotMap = lazy(() => import('../../location-moves/live/MoveSlotMap'));

type Props = {
  warehouse: string;
  locations: TransferOptions['locations'];
  label: string;
  value?: string;
  quantity: string;
  perCarton?: string | null;
  productDimensions?: ProductDimensions;
  measured?: MeasuredLoad;
  disabled: boolean;
  reserved: string[];
  onChange: (id: string) => void;
  /** Optional control of the 3D map, so a warning can reopen it ("Chọn ô khác"). */
  mapOpen?: boolean;
  onMapOpenChange?: (open: boolean) => void;
  /** 09/12/2026: server recommendation for this row; groups the list into Gợi ý / Vị trí khác / Không phù hợp. */
  advice?: PickerAdvice;
};

/** Locations shown under "Gợi ý"; further candidates go to "Vị trí khác" in the server's order. */
const SUGGESTED_COUNT = 5;

/** Why a bin cannot take this putaway line; '' when it can. Locked bins are never selectable.
 * 09/12/2026: a bin that already holds stock (any product or lot) stays selectable; its stock only uses volume. */
function unavailable(_packaging: string, slot: TransferOptions['locations'][number] | undefined, reserved: string[], quantity: string, perCarton?: string | null, productDimensions?: ProductDimensions, measured?: MeasuredLoad) {
  if (!slot || slot.locationType !== 'STORAGE' || !slot.isActive) return 'Ô này không phải ô lưu trữ đang hoạt động.';
  if (slot.lockedByStocktake) return `Ô ${slot.code} đang khóa kiểm kê.`;
  if (reserved.includes(slot.id)) return `Ô ${slot.code} đã chọn cho dòng này.`;
  if (slot.rackSetupPending) return `Ô ${slot.code} chưa cấu hình kệ.`;
  if (!fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured, true)) return `Ô chưa sẵn sàng để cất hàng.`;
  return '';
}

export function PutawayLocationField({warehouse, locations, label, value, quantity, perCarton, productDimensions, measured, disabled, reserved, onChange, mapOpen, onMapOpenChange, advice}: Props) {
  /** 10/12/2026: putaway is done by carton, so the room of a location is shown in whole cartons. */
  const roomText = (qtyBase: string) => wholeCartonsText(qtyBase, perCarton, unit, packagingName);
  const packagingName = usePackagingUnit().name;
  const packaging = packagingName.toLocaleLowerCase('vi');
  const unit = productDimensions?.baseUnit ?? 'đơn vị';
  const [ownOpen, setOwnOpen] = useState(false);
  const open = mapOpen ?? ownOpen;
  const setOpen = (next: boolean) => { setOwnOpen(next); onMapOpenChange?.(next); };
  const reason = (id: string) => unavailable(packaging, locations.find(slot => slot.id === id), reserved, quantity, perCarton, productDimensions, measured);
  const capacity=value?slotCapacity(locations.find(row=>row.id===value)??{},productDimensions,Number(perCarton)):undefined;
  const hint = (id: string) => { const text = loadHint(advice?.loads.get(id)); return text ? ' · ' + text : ''; };
  const plain = (slot: TransferOptions['locations'][number]) => {
    const why = reason(slot.id);
    const holds = slot.rackOccupied ? ' · Đang có hàng' : '';
    const suffix = slot.lockedByStocktake ? ' · Đang khóa kiểm kê' : why ? ' · Đã chọn cho dòng này' :
      slot.id !== value && !fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured) ? holds + ' · Có thể vượt sức chứa' : holds;
    return {value:slot.id, label:slot.code + suffix + hint(slot.id), disabled:!!why};
  };
  const fitting = locations.filter(slot => fitsSlot(slot, Number(quantity), Number(perCarton), productDimensions, measured, true));
  // 09/12/2026: with a recommendation the list has three headed groups; without one (loading, error) it stays flat.
  const options = !advice ? fitting.map(plain) : (() => {
    const listed = new Set([...advice.candidates.map(row => row.locationId), ...advice.unavailable.map(row => row.locationId)]);
    const ranked = advice.candidates.map(row => {
      const why = reason(row.locationId);
      const room = roomText(row.remainingQuantityBase);
      const byLoad = row.maxByLoadBase != null && row.maxByLoadBase === row.remainingQuantityBase ? ' theo tải trọng' : '';
      return { value: row.locationId, disabled: !!why, label: `${row.locationCode} · ${PRIORITY_LABELS[row.priorityCode]} · còn ${room}${byLoad}`
        + (row.fitsWholeRemaining ? '' : ' (không đủ cho cả lượng)') + hint(row.locationId) + (why ? ' · Đã chọn cho dòng này' : '') };
    });
    // The best SUGGESTED_COUNT candidates are the suggestion; the other eligible locations follow, ranked first.
    const suggested = ranked.slice(0, SUGGESTED_COUNT);
    const others = [...ranked.slice(SUGGESTED_COUNT), ...fitting.filter(slot => !listed.has(slot.id)).map(plain)];
    const blocked = advice.unavailable.map(row => ({ value: row.locationId, disabled: true, label: `${row.locationCode} · ${UNAVAILABLE_REASONS[row.reason]}` }));
    return [{ label: 'Gợi ý', title: 'Gợi ý', options: suggested }, { label: 'Vị trí khác', title: 'Vị trí khác', options: others },
      { label: 'Không phù hợp', title: 'Không phù hợp', options: blocked }].filter(group => group.options.length);
  })();
  const qty = Number(quantity) || 0;
  const notes: PickerNote[] = [];
  if (value && capacity && qty > Number(capacity.remaining)) notes.push({ tone: 'warning',
    text: `Vượt thể tích: ô còn ${roomText(String(capacity.remaining))} — cần xác nhận khi cất` });
  const load = value && advice ? loadNote(advice.loads.get(value), quantity, advice.unitWeightKg, advice.enforced) : undefined;
  if (load && load.tone !== 'info') notes.push(load);
  // 10/12/2026: one short line under the picker: room left by volume, then the load after this putaway.
  const summary = value ? [capacity ? `Còn chứa ${roomText(String(capacity.remaining))}` : 'Chưa đủ kích thước để tính sức chứa',
    load?.tone === 'info' ? load.text : ''].filter(Boolean).join(' · ') : '';
  const full = capacity ? `Tối đa theo thể tích ${capacity.max} ${unit}${capacity.maxCartons !== undefined ? ` (${capacity.maxCartons} ${packaging} nguyên)` : ''}, còn ${capacity.remaining} ${unit}` : undefined;
  return <div className="w-60 space-y-1">
    <div className="flex items-center gap-1">
      <Select aria-label={label} className="min-w-0 flex-1" popupMatchSelectWidth={false} showSearch optionFilterProp="label" placeholder="Chọn ô lưu trữ"
        disabled={disabled} value={value || undefined} onChange={id=>onChange(String(id))} options={options}/>
      <Tooltip title="Chọn vị trí bằng bản đồ 3D"><Button htmlType="button" variant="ghost" size="sm" aria-label={`${label}: chọn bằng bản đồ 3D`}
        leftIcon={<EnvironmentOutlined aria-hidden />} disabled={disabled} onClick={()=>setOpen(true)} /></Tooltip>
    </div>
    {summary && <p className="m-0 text-sm text-text-secondary tabular-nums" title={full}>{summary}</p>}
    {notes.map(note => <p key={note.text} role="alert"
      className={'m-0 whitespace-normal text-sm ' + (note.tone === 'danger' ? 'text-text-danger' : 'text-text-main')}>
      <WarningOutlined aria-hidden className="mr-1" />{note.text}</p>)}
    {open && !disabled && <Suspense fallback={<p role="status">Đang mở bản đồ…</p>}><SlotMap warehouse={warehouse} field="destination"
      current={value || ''} pickEmptyOnClick allowed={id=>!reason(id)} reason={reason}
      onPick={id=>{onChange(id);setOpen(false);}} onClose={()=>setOpen(false)}/></Suspense>}
  </div>;
}
