import { useState } from 'react';
import { SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Input, message } from '@shared/ui';
import { errorText } from '@shared/lib/documentError';
import { useSetLocationsMaxLoadMutation, type Location } from '../warehouse-stock/api';
import { maxLoadKgValue } from '../warehouse-stock/locationLoad';

type Props = { warehouseId: string; locations: Location[]; ids: string[]; disabled?: boolean };

const kg = (value: string) => `${Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 3 })} kg`;

/**
 * 09/12/2026 (user request): maximum load (kg) of the selected cell, or of every selected cell at once
 * (POST /warehouse-locations/max-load, all or nothing). An empty field is refused; "Bỏ giới hạn" clears the limit.
 */
export function CellsMaxLoad({ warehouseId, locations, ids, disabled }: Props) {
  const cells = locations.filter(row => ids.includes(row.id)).sort((a, b) => a.code.localeCompare(b.code, 'vi'));
  const values = [...new Set(cells.map(row => row.maxLoadKg == null ? '' : String(row.maxLoadKg)))];
  const shared = values.length === 1 ? values[0] : '';
  const key = cells.map(row => row.id).join() + '|' + shared;
  const [draft, setDraft] = useState({ key, text: shared });
  const [error, setError] = useState('');
  const [save, state] = useSetLocationsMaxLoadMutation();
  // A new selection (or new saved values) restarts the field from the current limit.
  const text = draft.key === key ? draft.text : shared;
  if (!cells.length) return null;

  const send = async (maxLoadKg: string | null) => {
    try {
      await save({ warehouseId, locationIds: cells.map(row => row.id), maxLoadKg, idempotencyKey: crypto.randomUUID() }).unwrap();
      message.success(maxLoadKg == null ? `Đã bỏ giới hạn tải của ${cells.length} ô.` : `Đã đặt tải trọng tối đa ${kg(maxLoadKg)} cho ${cells.length} ô.`);
      setError('');
    } catch (cause) { setError(errorText(cause)); }
  };
  const submit = () => {
    let value: string | null;
    try { value = maxLoadKgValue(text); } catch (cause) { setError((cause as Error).message); return; }
    if (value == null) { setError('Nhập tải trọng tối đa bằng kg, lớn hơn 0 (ví dụ 500).'); return; }
    void send(value);
  };
  const current = values.length === 1
    ? (shared ? `Hiện tại: ${kg(shared)} mỗi ô.` : 'Hiện tại: chưa đặt giới hạn tải.')
    : `Hiện tại các ô khác nhau: ${values.map(value => value ? kg(value) : 'chưa đặt').join(', ')}.`;
  const locked = disabled || state.isLoading;
  const id = 'cells-max-load';

  return <section className="rack-create-panel" aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}>Tải trọng tối đa · {cells.length} ô</h3>
    <p className="tier-help">{cells.length > 6 ? `${cells.slice(0, 6).map(row => row.code).join(', ')} và ${cells.length - 6} ô khác` : cells.map(row => row.code).join(', ')}</p>
    <form className="tier-form" noValidate onSubmit={event => { event.preventDefault(); submit(); }}>
      <label htmlFor={id}>
        <span>Tải trọng tối đa mỗi ô (kg) <span aria-hidden="true">*</span></span>
        <Input id={id} inputMode="decimal" autoComplete="off" disabled={locked} value={text} status={error ? 'error' : undefined}
          aria-required="true" aria-invalid={error ? true : undefined} aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
          onChange={event => { setDraft({ key, text: event.target.value }); if (error) setError(''); }} />
        <span id={`${id}-help`} className="tier-help">{current} Áp dụng cùng một giá trị cho mọi ô đã chọn.</span>
        {error && <span id={`${id}-error`} className="tier-error" role="alert">{error}</span>}
      </label>
      {state.isError && !error && <Alert type="error" showIcon title="Chưa lưu được tải trọng. Thử lại." />}
      <div className="warehouse3d-actions">
        <Button htmlType="submit" size="sm" variant="primary" leftIcon={<SaveOutlined aria-hidden />} loading={state.isLoading} disabled={locked}>
          Lưu cho {cells.length} ô
        </Button>
        {values.some(Boolean) && <Button size="sm" variant="outline" disabled={locked} onClick={() => void send(null)}>Bỏ giới hạn</Button>}
      </div>
    </form>
  </section>;
}
