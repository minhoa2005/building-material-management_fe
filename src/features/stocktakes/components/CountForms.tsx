import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input } from '@shared/ui';
import type { Count, Snapshot } from '../api';
import { toCountEntries, type UnitChoice } from '../countUnits';
import { requiredRule } from './PlanFields';

const DECIMAL = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

export const quantityRules = [
  ...requiredRule,
  { pattern: DECIMAL, message: 'Nhập số không âm, dùng dấu chấm cho phần thập phân' },
];

type Common = { stocktakeId: string; version: number; onDone: () => void };

/** Count fields: one base-unit field, or one field per unit (e.g. Thùng + Viên) converted exactly to the base unit. */
function CountQuantityFields({ choices }: { choices: UnitChoice[] }) {
  const values = Form.useWatch('units') as Record<string, string | undefined> | undefined;
  const base = choices[choices.length - 1];
  if (choices.length === 1)
    return <Form.Item name="countedQtyBase" label={`Số lượng thực đếm (${base.name})`} rules={quantityRules}>
      <Input inputMode="decimal" aria-label="Số lượng thực đếm" autoFocus/>
    </Form.Item>;
  const converted = toCountEntries(values ?? {}, choices);
  return <div className="space-y-2">
    <div className="grid gap-4 sm:grid-cols-2">
      {choices.map((choice, index) => <Form.Item key={choice.code} name={['units', choice.code]} label={choice.factor === '1' ? `${choice.name} lẻ` : `${choice.name} (1 = ${choice.factor} ${base.name})`}
        dependencies={index === choices.length - 1 ? choices.slice(0, -1).map(c => ['units', c.code]) : undefined}
        rules={[{ pattern: DECIMAL, message: 'Nhập số không âm, dùng dấu chấm cho phần thập phân' },
          ...(index === choices.length - 1 ? [({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => ({
            validator: () => (toCountEntries((getFieldValue('units') ?? {}) as Record<string, string>, choices) ? Promise.resolve() : Promise.reject(new Error('Vui lòng nhập thông tin'))),
          })] : [])]}>
        <Input inputMode="decimal" aria-label={choice.factor === '1' ? `Số lượng thực đếm (${choice.name} lẻ)` : `Số lượng thực đếm (${choice.name})`} autoFocus={index === 0}/>
      </Form.Item>)}
    </div>
    <p className="text-sm leading-normal text-text-secondary tabular-nums" aria-live="polite">Tổng quy đổi: {converted ? `${converted.total} ${base.name}` : '—'}</p>
  </div>;
}

/** Request body of a stock count; `quantityEntries` is sent only when a unit other than the base unit exists. */
export function countPayload(values: Record<string, unknown>, choices: UnitChoice[]) {
  if (choices.length === 1) return { countedQtyBase: values.countedQtyBase as string };
  const converted = toCountEntries((values.units ?? {}) as Record<string, string>, choices);
  return { countedQtyBase: converted?.total ?? '0', ...(converted?.entries.length ? { quantityEntries: converted.entries } : {}) };
}

// Counters count only good tiles into a good row; broken ones go to the damaged row (decision 18/11/2026).
const conditionHint: Record<string, string> = {
  GOOD: 'Chỉ đếm hàng còn tốt; viên vỡ/hỏng không tính vào số lượng ở trên. Ghi số viên vỡ tại đây để thủ kho giải trình chênh lệch.',
  DAMAGED: 'Dòng hàng hư hỏng: đếm cả các viên vỡ mới phát hiện tại vị trí này.',
};

/** Blind count of one frozen stock line: the form never receives the book quantity. */
export function StockCountForm({ stocktakeId, version, onDone, snapshot, choices, previous, title }: Common & { snapshot: Snapshot; choices: UnitChoice[]; previous?: Count; title: string }) {
  return <ActionForm title={title} url={`/stocktakes/${stocktakeId}/counts`} version={version}
    initial={{ countedQtyBase: '' }} onDone={onDone}
    prepare={v => ({
      targetType: 'STOCK',
      snapshotId: snapshot.id,
      ...countPayload(v, choices),
      ...(v.conditionNote ? { conditionNote: v.conditionNote } : {}),
      ...(previous ? { previousCountId: previous.id, recountReason: v.recountReason } : {}),
    })}>
    {previous && <Alert type="info" showIcon message={`Đã đếm lần ${previous.attemptNo}. Lần đếm mới được ghi thêm, không ghi đè kết quả cũ.`}/>}
    <CountQuantityFields choices={choices}/>
    {previous && <Form.Item name="recountReason" label="Lý do đếm lại" rules={requiredRule}><Input aria-label="Lý do đếm lại"/></Form.Item>}
    <Form.Item name="conditionNote" label="Ghi chú tình trạng hàng" extra={conditionHint[snapshot.qualityStatus] ?? 'Ghi tình trạng hàng nếu có điểm bất thường.'}>
      <Input aria-label="Ghi chú tình trạng hàng"/>
    </Form.Item>
  </ActionForm>;
}

/** Explicit zero confirmation of a scoped location that has no frozen stock line. */
export function EmptyLocationForm({ stocktakeId, version, onDone, locationId, previous, title }: Common & { locationId: string; previous?: Count; title: string }) {
  return <ActionForm title={title} url={`/stocktakes/${stocktakeId}/counts`} version={version} onDone={onDone}
    prepare={v => ({
      targetType: 'EMPTY_LOCATION',
      locationId,
      countedQtyBase: '0',
      ...(previous ? { previousCountId: previous.id, recountReason: v.recountReason } : {}),
    })}>
    <Alert type="info" showIcon message="Xác nhận vị trí này thực tế không có hàng (đếm bằng 0). Nếu thấy hàng, hãy dùng mục hàng phát hiện ngoài sổ."/>
    {previous && <Form.Item name="recountReason" label="Lý do xác nhận lại" rules={requiredRule}><Input aria-label="Lý do xác nhận lại"/></Form.Item>}
  </ActionForm>;
}
