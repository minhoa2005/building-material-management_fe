import { useState } from 'react';
import { Button, Input } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useStocktakeCommandMutation, type Snapshot } from '../api';
import { toCountEntries, type UnitChoice } from '../countUnits';

type Props = {
  stocktakeId: string;
  version: number;
  snapshot: Snapshot;
  choices: UnitChoice[];
  /** Accessible context of the row, e.g. location and lot. */
  rowLabel: string;
  /** True while any row is saving or the refreshed version has not arrived yet. */
  disabled: boolean;
  onSaving: () => void;
  /** Called with the version returned by the server, or `undefined` when the save failed. */
  onSettled: (version?: number) => void;
};

/**
 * First blind count of one frozen line straight from the table: one small input per unit and a save
 * button. Recounts and condition notes keep using the dialog, which also asks for the recount reason.
 */
export function InlineCountEntry({ stocktakeId, version, snapshot, choices, rowLabel, disabled, onSaving, onSettled }: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [send, state] = useStocktakeCommandMutation();
  const retry = useRetryableCommand();
  const converted = toCountEntries(values, choices);
  const invalid = Object.values(values).some(value => value.trim() !== '') && !converted;
  const base = choices[choices.length - 1];
  // After a network/5xx result the exact previous command is resent, so its values must not change.
  const locked = retry.uncertain;

  const save = async () => {
    if (!converted || disabled) return;
    const url = `/stocktakes/${stocktakeId}/counts`;
    const body = {
      targetType: 'STOCK',
      snapshotId: snapshot.id,
      countedQtyBase: converted.total,
      ...(choices.length > 1 && converted.entries.length ? { quantityEntries: converted.entries } : {}),
      idempotencyKey: crypto.randomUUID(),
      expectedVersion: version,
    };
    onSaving();
    try {
      const result = await retry.run(url, body, payload => send({ url, body: payload }).unwrap()) as { version?: number };
      setValues({});
      onSettled(result.version);
    } catch {
      // The global error middleware reports the refusal; the entered values stay for a retry.
      onSettled();
    }
  };

  // Antd input widths beat Tailwind's layered utilities, so each input sits in a fixed-width box.
  return <div className="flex flex-wrap items-center gap-2">
    {choices.map(choice => <span key={choice.code} className="flex items-center gap-1">
      <span className="text-sm leading-normal text-text-secondary">{choice.name}</span>
      <span className="w-20"><Input size="small" inputMode="decimal" aria-label={`Số đếm ${choice.name} — ${rowLabel}`} aria-invalid={invalid || undefined} disabled={locked}
        value={values[choice.code] ?? ''} onChange={event => setValues(current => ({ ...current, [choice.code]: event.target.value }))}
        onPressEnter={() => void save()}/></span>
    </span>)}
    <Button size="small" disabled={disabled || !converted} loading={state.isLoading} aria-label={`Lưu số đếm — ${rowLabel}`} onClick={() => void save()}>
      {retry.uncertain ? 'Thử lại' : 'Lưu'}
    </Button>
    {choices.length > 1 && converted && <span className="text-sm leading-normal text-text-secondary tabular-nums">= {converted.total} {base.name}</span>}
    {invalid && <span role="alert" className="text-sm leading-normal text-status-danger">Nhập số không âm, dùng dấu chấm</span>}
    {locked && <span role="status" className="text-sm leading-normal text-text-secondary">Chưa xác định kết quả lần lưu trước; bấm Thử lại để gửi lại đúng số đang hiện.</span>}
  </div>;
}
