import { memo, useState } from 'react';
import { Input, Select } from '@shared/ui';
import type { ReasonCode, StocktakeLine } from '../api';
import { isZeroDecimal } from '../decimal';
import { reasonOptions, reasonText } from '../model';

type Props = {
  line: StocktakeLine;
  editable: boolean;
  saving: boolean;
  error: string;
  onSave: (line: StocktakeLine, reasonCode: ReasonCode, reasonNote?: string) => void;
};

/**
 * The counter's reason for a line whose saved count differs from the book (user decision 23 Nov 2026). Shown only on
 * such lines; "Khác" opens a box for the typed reason. Mount it with `key={line.latestCountId}`: a new count needs a
 * new reason, so the local choice starts over.
 */
export const LineReasonField = memo(function LineReasonField({ line, editable, saving, error, onSave }: Props) {
  const saved = line.countReason;
  const [code, setCode] = useState<ReasonCode | undefined>(saved?.reasonCode);
  const [note, setNote] = useState(saved?.reasonNote ?? '');
  const differs = !line.settlement && !!line.latestCountId && line.differenceBase !== null && !isZeroDecimal(line.differenceBase);
  if (!differs) return null;
  const sku = line.sku ?? '';
  if (!editable) return <div className="text-left text-sm leading-normal text-text-secondary">{saved ? `Lý do: ${reasonText(saved)}` : 'Chưa chọn lý do'}</div>;

  const saveNote = () => {
    const text = note.trim();
    if (code === 'OTHER' && text && (saved?.reasonCode !== 'OTHER' || saved.reasonNote !== text)) onSave(line, 'OTHER', text);
  };
  return <div className="space-y-1 text-left">
    <Select<ReasonCode> size="small" className="w-full min-w-40" aria-label={`Lý do chênh lệch ${sku}`} placeholder="Chọn lý do chênh lệch"
      options={reasonOptions} value={code} disabled={saving} status={!saved || error ? 'error' : undefined}
      onChange={value => { setCode(value); if (value !== 'OTHER') onSave(line, value); }}/>
    {code === 'OTHER' && <Input size="small" aria-label={`Lý do khác ${sku}`} placeholder="Nhập lý do khác" maxLength={500} value={note} disabled={saving}
      status={note.trim() ? undefined : 'error'} onChange={event => setNote(event.target.value)} onBlur={saveNote} onPressEnter={saveNote}/>}
    {error && <div role="alert" className="text-sm leading-normal text-text-danger">{error}</div>}
    {saving && <div className="text-sm leading-normal text-text-secondary">Đang lưu…</div>}
  </div>;
});
