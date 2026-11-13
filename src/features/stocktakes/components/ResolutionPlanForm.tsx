import { useMemo } from 'react';
import { ActionForm } from '@features/sales-execution';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import type { Stocktake } from '../api';
import { absDecimal, compareDecimal, isNegativeDecimal } from '../decimal';
import type { Labels } from '../labels';
import { actionLabels, selectedCountsOf, type ReconRow } from '../model';
import { quantityRules } from './CountForms';
import { requiredRule } from './PlanFields';

type Line = { actionKind: 'DELTA' | 'RECLASS' | 'RELOCATE'; snapshotId?: string; toSnapshotId?: string; qtyBase?: string };

function PlanLine({ name, rows, labels, onRemove }: { name: number; rows: ReconRow[]; labels: Labels; onRemove: () => void }) {
  const kind = Form.useWatch(['items', name, 'actionKind'], Form.useFormInstance()) as Line['actionKind'] | undefined;
  const options = rows.map(r => ({ value: r.snapshot.id, label: `${labels.location(r.snapshot.locationId)} · ${labels.lot(r.snapshot.batchId)} · ${r.snapshot.qualityStatus} · lệch ${r.diff}` }));
  const moves = kind === 'RECLASS' || kind === 'RELOCATE';
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
    <Form.Item name={[name, 'actionKind']} label="Cách xử lý" rules={requiredRule}>
      <Select aria-label="Cách xử lý" options={Object.entries(actionLabels).map(([value, label]) => ({ value, label }))}/>
    </Form.Item>
    <Form.Item name={[name, 'snapshotId']} label={moves ? 'Từ nhóm tồn' : 'Nhóm tồn lệch'} rules={requiredRule}>
      <Select aria-label={moves ? 'Từ nhóm tồn' : 'Nhóm tồn lệch'} showSearch optionFilterProp="label" options={options}/>
    </Form.Item>
    {moves && <Form.Item name={[name, 'toSnapshotId']} label="Đến nhóm tồn" rules={requiredRule}>
      <Select aria-label="Đến nhóm tồn" showSearch optionFilterProp="label" options={options}/>
    </Form.Item>}
    <Form.Item name={[name, 'qtyBase']} label="Số lượng xử lý (đơn vị gốc)" rules={quantityRules}>
      <Input inputMode="decimal" aria-label="Số lượng xử lý"/>
    </Form.Item>
    <Button onClick={onRemove}>Bỏ dòng</Button>
  </div>;
}

type Props = { doc: Stocktake; rows: ReconRow[]; labels: Labels };

/** Staff proposes how every discrepancy is resolved (DELTA / RECLASS / RELOCATE). */
export function ResolutionPlanForm({ doc, rows, labels }: Props) {
  const discrepancies = useMemo(() => rows.filter(r => r.diff), [rows]);
  const initial = useMemo(() => ({
    reason: '',
    items: discrepancies.map<Line>(r => ({ actionKind: 'DELTA', snapshotId: r.snapshot.id, qtyBase: absDecimal(r.diff ?? '0') })),
  }), [discrepancies]);
  const counts = useMemo(() => new Map(selectedCountsOf(doc, rows).map(c => [c.snapshotId, c.countId])), [doc, rows]);

  const buildItem = (line: Line) => {
    const from = discrepancies.find(r => r.snapshot.id === line.snapshotId);
    const countId = from && counts.get(from.snapshot.id);
    if (!from || !countId || !from.diff || !line.qtyBase) throw new Error('Mỗi dòng cần chọn nhóm tồn lệch và số lượng');
    if (compareDecimal(line.qtyBase, '0') <= 0) throw new Error('Số lượng xử lý phải lớn hơn 0');
    if (line.actionKind === 'DELTA') {
      if (compareDecimal(line.qtyBase, absDecimal(from.diff)) > 0) throw new Error('Lượng điều chỉnh vượt chênh lệch của nhóm tồn');
      return { snapshotId: from.snapshot.id, countId, actionKind: 'DELTA', qtyBase: line.qtyBase, deltaQty: `${isNegativeDecimal(from.diff) ? '-' : ''}${line.qtyBase}` };
    }
    const to = discrepancies.find(r => r.snapshot.id === line.toSnapshotId);
    if (!to || to.snapshot.id === from.snapshot.id) throw new Error('Chọn nhóm tồn đích khác nhóm tồn nguồn');
    if (!from.snapshot.sourceBalanceId || !to.snapshot.sourceBalanceId) throw new Error('Nhóm tồn chưa có số dư nguồn để chuyển');
    return { snapshotId: from.snapshot.id, countId, actionKind: line.actionKind, qtyBase: line.qtyBase, fromBalanceId: from.snapshot.sourceBalanceId, toBalanceId: to.snapshot.sourceBalanceId };
  };

  return <ActionForm key={`${doc.version}`} title="Gửi phương án xử lý chênh lệch" url={`/stocktakes/${doc.id}/resolution-plans`} version={doc.version} initial={initial}
    prepare={v => {
      const items = (v.items as Line[] | undefined) ?? [];
      if (!items.length) throw new Error('Cần ít nhất một dòng xử lý');
      return { scopeVersion: doc.header.scopeVersion, selectedCounts: selectedCountsOf(doc, rows), items: items.map(buildItem), reason: v.reason };
    }}>
    <Alert type="info" showIcon message="Mỗi chênh lệch cần được xử lý đúng bằng số đếm thực tế. Dùng đổi chất lượng/vị trí khi tổng không đổi (ví dụ 2 viên vỡ), tránh tạo thiếu rồi hủy thêm."/>
    <Form.List name="items">{(fields, { add, remove }) => <div className="space-y-4">
      {fields.map(field => <PlanLine key={field.key} name={field.name} rows={discrepancies} labels={labels} onRemove={() => remove(field.name)}/>)}
      <Button onClick={() => add({ actionKind: 'DELTA' })}>Thêm dòng xử lý</Button>
    </div>}</Form.List>
    <Form.Item name="reason" label="Lý do / giải trình" rules={requiredRule}><Input aria-label="Lý do phương án"/></Form.Item>
  </ActionForm>;
}
