import { memo, useState } from 'react';
import { CheckCircleOutlined } from '@ant-design/icons';
import { Button, Input, Select } from '@shared/ui';
import { currencyLabel, formatDecimal, formatQuantity } from '@shared/lib/format';
import type { StocktakeLine } from '../api';
import { compareDecimal, isNegativeDecimal, isNonNegativeDecimal, mulDecimal, subDecimal } from '../decimal';
import { countPrecisionProblem, toCountedValue, type CountedValue, type UnitChoice } from '../countUnits';
import { unitOf } from '../model';
import { useDraft, type DraftStore } from './countDrafts';
import { DifferenceCell } from './LineCells';

const INVALID = 'Nhập số không âm (ví dụ 12 hoặc 12,5).';

/** The unit a line is being counted in (defaults to its base unit, the first choice). */
function useChosenUnit(units: DraftStore, id: string, choices: UnitChoice[]): UnitChoice {
  const code = useDraft(units, id);
  return choices.find(choice => choice.code === code) ?? choices[0];
}

type InputProps = {
  line: StocktakeLine;
  store: DraftStore;
  /** Per-line unit being entered; only lines with several choices ever write to it. */
  units: DraftStore;
  /** Base unit first; a line with one choice shows the plain box without a unit switch. */
  choices: UnitChoice[];
  editable: boolean;
  /** The Owner asked for a recount and no newer attempt exists yet: an unchanged number must still be recorded. */
  pendingRecount: boolean;
  /** Reason recorded when a line that already has a count is counted again (the backend requires one); never typed by staff. */
  defaultReason: string;
  saving: boolean;
  error: string;
  onSave: (line: StocktakeLine, counted: CountedValue, reason: string) => void;
};

/**
 * The always-visible count box of one line. Draft and reason live here, so typing does not re-render the table; the
 * value is handed to the table only when saved (blur with a changed value, Enter or the explicit buttons). Lines whose
 * product has more than one countable unit get a compact unit switch; what is typed converts to the base unit.
 */
export const LineCountInput = memo(function LineCountInput({ line, store, units, choices, editable, pendingRecount, defaultReason, saving, error, onSave }: InputProps) {
  const id = line.snapshotId;
  const draft = useDraft(store, id);
  const choice = useChosenUnit(units, id, choices);
  const base = choices[0];
  const inBase = choice.code === base.code;
  const [localError, setLocalError] = useState('');
  // Another unit has no stored typed value to show, so its box starts empty; the base unit shows the saved count.
  const value = draft ?? (inBase ? line.countedQtyBase ?? '' : '');
  const counted = draft === undefined ? null : toCountedValue(draft, choice, base);
  const dirty = draft !== undefined && (inBase ? draft.trim() !== (line.countedQtyBase ?? '')
    : counted === null ? draft.trim() !== '' : line.countedQtyBase === null || compareDecimal(counted.total, line.countedQtyBase) !== 0);
  const shownError = localError || error;
  const label = `Số lượng thực tế ${line.sku ?? ''} lô ${line.manufacturerLot ?? ''}`.trim();

  const submit = () => {
    const text = value.trim();
    if (!text) return;
    const result = toCountedValue(text, choice, base);
    if (!result) { setLocalError(INVALID); return; }
    const precisionProblem = countPrecisionProblem(text, result);
    if (precisionProblem) { setLocalError(precisionProblem); return; }
    const unchanged = line.countedQtyBase !== null && compareDecimal(result.total, line.countedQtyBase) === 0;
    // An ordinary unchanged value is not a new count; a line sent back for recount needs its new attempt even when equal.
    if (unchanged && !pendingRecount) { setLocalError(''); return; }
    setLocalError('');
    onSave(line, result, defaultReason);
  };

  const switchUnit = choices.length > 1
    ? <Select size="small" className="w-24" aria-label={`Đơn vị đếm ${line.sku ?? ''}`} value={choice.code} disabled={!editable}
      options={choices.map(option => ({ value: option.code, label: option.name }))}
      onChange={code => { units.set(id, code); store.set(id, undefined); setLocalError(''); }}/>
    : undefined;

  return <div className="space-y-1">
    <Input inputMode="decimal" aria-label={label} suffix={switchUnit ? undefined : unitOf(line)} addonAfter={switchUnit}
      value={value} disabled={!editable} status={shownError ? 'error' : undefined}
      onChange={event => { store.set(id, event.target.value.replace(',', '.')); setLocalError(''); }}
      // Tabbing through an untouched box must not record anything (a draft kept after a save is not a new count);
      // only a changed value is saved on blur. Enter and the explicit buttons are the deliberate way to resubmit.
      onBlur={() => { if (dirty) submit(); }} onPressEnter={submit}/>
    {!inBase && counted && <div className="text-sm leading-normal tabular-nums text-text-secondary" aria-live="polite">= {formatQuantity(counted.total, base.name)}</div>}
    {editable && pendingRecount && !dirty && !saving && value.trim() !== '' && <Button size="small" variant="outline" onClick={submit}>Xác nhận số này</Button>}
    {shownError && <div role="alert" className="text-sm leading-normal text-text-danger">{shownError}</div>}
    {saving ? <div className="text-sm leading-normal text-text-secondary">Đang lưu…</div>
      : !dirty && line.attemptCount > 0 && !shownError && !pendingRecount && <div className="text-sm leading-normal text-text-secondary"><CheckCircleOutlined/> Đã lưu · lần {line.attemptCount}</div>}
  </div>;
});

type DifferenceProps = { line: StocktakeLine; store: DraftStore; units: DraftStore; choices: UnitChoice[] };

/** Difference of a line in the base unit; follows the draft (converted from the chosen unit) while it is typed. */
function usePreviewDifference(line: StocktakeLine, store: DraftStore, units: DraftStore, choices: UnitChoice[]): string | null {
  const draft = useDraft(store, line.snapshotId)?.trim();
  const choice = useChosenUnit(units, line.snapshotId, choices);
  const counted = draft ? toCountedValue(draft, choice, choices[0]) : null;
  return counted && isNonNegativeDecimal(counted.total) ? subDecimal(counted.total, line.bookQtyBase) : line.differenceBase;
}

export const LineDifference = memo(function LineDifference({ line, store, units, choices }: DifferenceProps) {
  const diff = usePreviewDifference(line, store, units, choices);
  return <DifferenceCell diff={diff} unit={unitOf(line)}/>;
});

type MoneyProps = { line: StocktakeLine; store: DraftStore; units: DraftStore; prices: DraftStore; choices: UnitChoice[]; editable: boolean };

/**
 * Money view of the count difference. Stocktake payloads carry no price, so staff enter a unit price for the line and
 * the value is computed locally for display only; it is never sent to or stored by the backend.
 */
export const LineMoneyDifference = memo(function LineMoneyDifference({ line, store, units, prices, choices, editable }: MoneyProps) {
  const id = line.snapshotId;
  const price = useDraft(prices, id)?.trim() ?? '';
  const diff = usePreviewDifference(line, store, units, choices);
  const validPrice = price !== '' && isNonNegativeDecimal(price);
  const amount = diff !== null && validPrice ? mulDecimal(diff, price) : null;
  const unit = unitOf(line) ?? 'đơn vị gốc';
  return <div className="space-y-1">
    <Input size="small" inputMode="decimal" className="w-32" aria-label={`Đơn giá theo ${unit} của ${line.sku ?? ''} lô ${line.manufacturerLot ?? ''}`}
      placeholder={`Đơn giá / ${unit}`} suffix={currencyLabel('VND')} value={price} disabled={!editable}
      status={price !== '' && !validPrice ? 'error' : undefined}
      onChange={event => prices.set(id, event.target.value.replace(',', '.'))}/>
    <div className={`text-sm leading-normal tabular-nums ${amount !== null && isNegativeDecimal(amount) ? 'text-text-danger' : 'text-text-secondary'}`} aria-live="polite">
      {amount === null ? 'Chênh lệch tiền: —' : `Chênh lệch tiền: ${formatDecimal(amount)} ${currencyLabel('VND')}`}
    </div>
    {price !== '' && !validPrice && <div role="alert" className="text-sm leading-normal text-text-danger">Đơn giá không hợp lệ.</div>}
  </div>;
});
