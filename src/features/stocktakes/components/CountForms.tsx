import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input } from '@shared/ui';
import type { Count, Snapshot } from '../api';
import { requiredRule } from './PlanFields';

export const quantityRules = [
  ...requiredRule,
  { pattern: /^(?:0|[1-9]\d*)(?:\.\d+)?$/, message: 'Nhập số không âm, dùng dấu chấm cho phần thập phân' },
];

type Common = { stocktakeId: string; version: number; onDone: () => void };

/** Blind count of one frozen stock line: the form never receives the book quantity. */
export function StockCountForm({ stocktakeId, version, onDone, snapshot, previous, title }: Common & { snapshot: Snapshot; previous?: Count; title: string }) {
  return <ActionForm title={title} url={`/stocktakes/${stocktakeId}/counts`} version={version}
    initial={{ countedQtyBase: '' }} onDone={onDone}
    prepare={v => ({
      targetType: 'STOCK',
      snapshotId: snapshot.id,
      countedQtyBase: v.countedQtyBase,
      ...(v.conditionNote ? { conditionNote: v.conditionNote } : {}),
      ...(previous ? { previousCountId: previous.id, recountReason: v.recountReason } : {}),
    })}>
    {previous && <Alert type="info" showIcon message={`Đã đếm lần ${previous.attemptNo}. Lần đếm mới được ghi thêm, không ghi đè kết quả cũ.`}/>}
    <Form.Item name="countedQtyBase" label="Số lượng thực đếm (đơn vị gốc)" rules={quantityRules}>
      <Input inputMode="decimal" aria-label="Số lượng thực đếm" autoFocus/>
    </Form.Item>
    {previous && <Form.Item name="recountReason" label="Lý do đếm lại" rules={requiredRule}><Input aria-label="Lý do đếm lại"/></Form.Item>}
    <Form.Item name="conditionNote" label="Ghi chú tình trạng hàng"><Input aria-label="Ghi chú tình trạng hàng"/></Form.Item>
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
