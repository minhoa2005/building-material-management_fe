import { useMemo } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { ActionForm } from '@features/sales-execution';
import { Alert, Button, Form, Input, Select, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Stocktake } from '../api';
import { absDecimal, addDecimal, compareDecimal, isNegativeDecimal, subDecimal } from '../decimal';
import type { Labels } from '../labels';
import { ownerLabels, qualityLabels, reasonLabels, selectedCountsOf, type ReconRow } from '../model';
import { actionOf, canCreateDamaged, coverage, partners, reasonOptions, suggestLines, type PlanLine, type ReasonCode } from '../resolutionPlan';
import { quantityRules } from './CountForms';
import { requiredRule } from './PlanFields';

type Props = { doc: Stocktake; rows: ReconRow[]; labels: Labels };
type Field = { key: number; name: number };

const signed = (diff: string) => (diff.startsWith('-') ? diff : `+${diff}`);
const describe = (row: ReconRow) => `${qualityLabels[row.snapshot.qualityStatus] ?? row.snapshot.qualityStatus} · ${ownerLabels[row.snapshot.ownerType] ?? row.snapshot.ownerType}`;

/** Editable plan lines as a table: one row per reason, pre-filled from the discrepancies. */
function PlanLinesTable({ rows, allRows, labels, fields, add, remove }: { rows: ReconRow[]; allRows: ReconRow[]; labels: Labels; fields: Field[]; add: (line: PlanLine, index?: number) => void; remove: (index: number) => void }) {
  const form = Form.useFormInstance();
  const lines = (Form.useWatch('items', form) as PlanLine[] | undefined) ?? [];
  const byId = useMemo(() => new Map(rows.map(row => [row.snapshot.id, row])), [rows]);
  const handled = coverage(lines);
  const unit = (row?: ReconRow) => row?.snapshot.baseUnitSnapshot ?? '';
  const groupLabel = (row: ReconRow) => `${labels.location(row.snapshot.locationId)} · ${describe(row)} · lệch ${signed(row.diff ?? '0')}`;
  const rowOf = (index: number) => byId.get(lines[index]?.snapshotId ?? '');

  const pairing = lines.some(line => line?.reasonCode === 'DAMAGED' || line?.reasonCode === 'MISPLACED');
  const columns: ColumnsType<Field> = [
    {
      title: 'Nhóm tồn lệch',
      width: 260,
      render: (_, field) => {
        const row = rowOf(field.name);
        return row
          ? <div className="min-w-0 space-y-1 leading-normal">
            {/* Registers the fixed group so it is part of the submitted values. */}
            <Form.Item name={[field.name, 'snapshotId']} hidden noStyle><Input/></Form.Item>
            <div className="font-medium">{labels.location(row.snapshot.locationId)}</div>
            <div className="text-sm text-text-secondary">{labels.lot(row.snapshot.batchId)} · {describe(row)}</div>
          </div>
          : <Form.Item name={[field.name, 'snapshotId']} rules={requiredRule} className="mb-0">
            <Select aria-label="Nhóm tồn lệch" showSearch optionFilterProp="label" placeholder="Chọn nhóm tồn lệch" className="w-60"
              options={rows.map(r => ({ value: r.snapshot.id, label: `${groupLabel(r)} · ${labels.lot(r.snapshot.batchId)}` }))}/>
          </Form.Item>;
      },
    },
    {
      title: 'Chênh lệch',
      align: 'right',
      render: (_, field) => {
        const row = rowOf(field.name);
        return row?.diff ? <span className="whitespace-nowrap tabular-nums">{signed(row.diff)} {unit(row)}</span> : '—';
      },
    },
    {
      title: 'Lý do',
      render: (_, field) => {
        const row = rowOf(field.name);
        return <Form.Item name={[field.name, 'reasonCode']} rules={requiredRule} className="mb-0">
          <Select aria-label="Lý do chênh lệch" className="w-48" placeholder="Chọn lý do" popupMatchSelectWidth={false}
            onChange={(reason: ReasonCode) => form.setFieldValue(['items', field.name, 'otherSnapshotId'], row ? partners(row, reason, rows)[0]?.snapshot.id : undefined)}
            options={reasonOptions(row, rows, allRows).map(option => ({
              value: option.value,
              label: option.disabledReason ? `${reasonLabels[option.value]} (${option.disabledReason})` : reasonLabels[option.value],
              disabled: !!option.disabledReason,
            }))}/>
        </Form.Item>;
      },
    },
    ...(!pairing ? [] : [{
      title: 'Chuyển sang / nhận từ',
      render: (_: unknown, field: Field) => {
        const line = lines[field.name];
        const row = rowOf(field.name);
        const options = row ? partners(row, line?.reasonCode, rows) : [];
        if (!row || (line?.reasonCode !== 'DAMAGED' && line?.reasonCode !== 'MISPLACED')) return <span className="text-text-secondary">—</span>;
        if (!options.length) return <span className="text-sm text-text-secondary">Sang hàng hư hỏng tại cùng vị trí</span>;
        const short = isNegativeDecimal(row.diff ?? '0');
        return <Form.Item name={[field.name, 'otherSnapshotId']} rules={requiredRule} className="mb-0">
          <Select aria-label="Nhóm đối ứng" className="w-56" placeholder={short ? 'Chuyển sang nhóm' : 'Nhận từ nhóm'}
            options={options.map(other => ({ value: other.snapshot.id, label: `${short ? 'Sang' : 'Từ'} ${groupLabel(other)}` }))}/>
        </Form.Item>;
      },
    }]),
    {
      title: 'Số lượng',
      render: (_, field) => <Form.Item name={[field.name, 'qtyBase']} rules={quantityRules} className="mb-0">
        <Input inputMode="decimal" aria-label="Số lượng theo lý do" className="w-28" suffix={unit(rowOf(field.name)) || undefined}/>
      </Form.Item>,
    },
    {
      title: 'Ghi chú',
      render: (_, field) => <Form.Item name={[field.name, 'reasonNote']} className="mb-0"
        rules={[{ validator: (_rule: unknown, value?: string) => (lines[field.name]?.reasonCode === 'OTHER' && !value?.trim() ? Promise.reject(new Error('Lý do "Khác" cần ghi chú')) : Promise.resolve()) }]}>
        <Input aria-label="Ghi chú lý do" className="w-44" maxLength={500} placeholder={lines[field.name]?.reasonCode === 'OTHER' ? 'Bắt buộc' : 'Không bắt buộc'}/>
      </Form.Item>,
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      align: 'center',
      render: (_, field) => {
        const row = rowOf(field.name);
        // Whatever the group's lines do not yet hold, whether or not they have a reason yet.
        const entered = lines.filter(l => l?.snapshotId === row?.snapshot.id && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(l?.qtyBase?.trim() ?? ''))
          .reduce((total, l) => addDecimal(total, l.qtyBase!.trim()), '0');
        const rest = row ? subDecimal(absDecimal(row.diff ?? '0'), entered) : '0';
        return <div className="flex gap-1">
          <Button variant="ghost" size="sm" icon={<PlusOutlined/>} aria-label="Thêm lý do cho nhóm này" title="Thêm lý do cho nhóm này" disabled={!row}
            onClick={() => add({ snapshotId: row?.snapshot.id, qtyBase: compareDecimal(rest, '0') > 0 ? rest : undefined }, field.name + 1)}/>
          <Button variant="ghost" size="sm" icon={<DeleteOutlined/>} aria-label="Bỏ dòng" title="Bỏ dòng" onClick={() => remove(field.name)}/>
        </div>;
      },
    },
  ];

  // A row is fully handled when its lines (paired moves count on both sides) add up to its discrepancy.
  const status = rows.map(row => ({ row, done: handled.get(row.snapshot.id) ?? '0', need: absDecimal(row.diff ?? '0') }));
  const open = status.filter(s => compareDecimal(s.done, s.need) !== 0);

  return <div className="space-y-4">
    <Table<Field> rowKey="key" dataSource={fields} columns={columns} pagination={false} scroll={{ x: 'max-content' }}
      locale={{ emptyText: 'Chưa có dòng xử lý. Bấm "Thêm dòng xử lý".' }}/>
    <Button type="default" icon={<PlusOutlined/>} onClick={() => add({})}>Thêm dòng xử lý</Button>
    {open.length
      ? <Alert type="warning" showIcon message={`Còn ${open.length} nhóm tồn chưa giải trình đủ chênh lệch — chưa gửi được phương án`}
        description={<ul className="space-y-1">
          {open.map(s => <li key={s.row.snapshot.id} className="tabular-nums">
            {labels.location(s.row.snapshot.locationId)} · {labels.lot(s.row.snapshot.batchId)} · {describe(s.row)}: đã giải trình {s.done}/{s.need} {unit(s.row)}
            {compareDecimal(s.done, s.need) > 0 && <Tag className="ml-2">Vượt chênh lệch</Tag>}
          </li>)}
        </ul>}/>
      : <Alert type="success" showIcon message="Mọi chênh lệch đã được giải trình đủ số lượng."/>}
  </div>;
}

/** The storekeeper explains every discrepancy by reason and sends the plan to the owner for approval. */
export function ResolutionPlanForm({ doc, rows, labels }: Props) {
  const discrepancies = useMemo(() => rows.filter(r => r.diff), [rows]);
  const initial = useMemo(() => ({ reason: '', items: suggestLines(discrepancies) }), [discrepancies]);
  const counts = useMemo(() => new Map(selectedCountsOf(doc, rows).map(c => [c.snapshotId, c.countId])), [doc, rows]);

  const buildItem = (line: PlanLine) => {
    const row = discrepancies.find(r => r.snapshot.id === line.snapshotId);
    if (!row?.diff || !line.qtyBase || !line.reasonCode) throw new Error('Mỗi dòng cần chọn nhóm tồn lệch, lý do và số lượng');
    if (compareDecimal(line.qtyBase, '0') <= 0) throw new Error('Số lượng phải lớn hơn 0');
    if (compareDecimal(line.qtyBase, absDecimal(row.diff)) > 0) throw new Error('Số lượng vượt chênh lệch của nhóm tồn');
    const reasonNote = line.reasonNote?.trim();
    if (line.reasonCode === 'OTHER' && !reasonNote) throw new Error('Lý do "Khác" cần ghi chú cụ thể');
    const reason = { reasonCode: line.reasonCode, ...(reasonNote ? { reasonNote } : {}) };
    const actionKind = actionOf(line, row, discrepancies);
    if (actionKind === 'DELTA') {
      const countId = counts.get(row.snapshot.id);
      if (!countId) throw new Error('Nhóm tồn chưa có lần đếm được chọn');
      return { snapshotId: row.snapshot.id, countId, actionKind, qtyBase: line.qtyBase, deltaQty: `${isNegativeDecimal(row.diff) ? '-' : ''}${line.qtyBase}`, ...reason };
    }
    if (line.reasonCode === 'DAMAGED' && !line.otherSnapshotId) {
      // Broken tiles with no damaged row in the session: they move to a new damaged group at the same location.
      const countId = counts.get(row.snapshot.id);
      if (!countId || !canCreateDamaged(row, rows)) throw new Error('Chọn nhóm hàng hư hỏng để chuyển viên vỡ sang');
      return { snapshotId: row.snapshot.id, countId, actionKind, qtyBase: line.qtyBase, fromBalanceId: row.snapshot.sourceBalanceId, ...reason };
    }
    const other = partners(row, line.reasonCode, discrepancies).find(r => r.snapshot.id === line.otherSnapshotId);
    if (!other?.diff) throw new Error('Chọn nhóm tồn đối ứng phù hợp');
    if (compareDecimal(line.qtyBase, absDecimal(other.diff)) > 0) throw new Error('Số lượng chuyển vượt chênh lệch của nhóm tồn đối ứng');
    // Stock moves from the group that is short (negative difference) to the group with the surplus.
    const [from, to] = isNegativeDecimal(row.diff) ? [row, other] : [other, row];
    const countId = counts.get(from.snapshot.id);
    if (!countId || !from.snapshot.sourceBalanceId || !to.snapshot.sourceBalanceId) throw new Error('Nhóm tồn chưa có số dư nguồn để chuyển');
    return { snapshotId: from.snapshot.id, countId, actionKind, qtyBase: line.qtyBase, fromBalanceId: from.snapshot.sourceBalanceId, toBalanceId: to.snapshot.sourceBalanceId, ...reason };
  };

  return <ActionForm key={`${doc.version}`} title="Gửi phương án xử lý chênh lệch" url={`/stocktakes/${doc.id}/resolution-plans`} version={doc.version} initial={initial}
    prepare={v => {
      const items = (v.items as PlanLine[] | undefined) ?? [];
      if (!items.length) throw new Error('Cần ít nhất một dòng xử lý');
      const built = items.map(buildItem);
      // Close refuses opposite adjustments of one lot and owner: those must be a quality or location change.
      const signs = new Map<string, Set<boolean>>();
      for (const line of items) {
        const row = discrepancies.find(r => r.snapshot.id === line.snapshotId);
        if (!row?.diff || actionOf(line, row, discrepancies) !== 'DELTA') continue;
        const group = `${row.snapshot.batchId}:${row.snapshot.ownerType}:${row.snapshot.ownerId ?? ''}`;
        signs.set(group, (signs.get(group) ?? new Set()).add(isNegativeDecimal(row.diff)));
        if (signs.get(group)!.size > 1) throw new Error(`Cùng lô ${labels.lot(row.snapshot.batchId)} có cả điều chỉnh tăng và giảm. Phần bù nhau hãy chọn lý do "${reasonLabels.MISPLACED}" hoặc "${reasonLabels.DAMAGED}".`);
      }
      // An approved plan cannot be replaced, so an incomplete one would block closing: refuse it here.
      const handled = coverage(items);
      const open = discrepancies.filter(r => compareDecimal(handled.get(r.snapshot.id) ?? '0', absDecimal(r.diff ?? '0')) !== 0);
      if (open.length) throw new Error(`Phương án phải giải trình đủ toàn bộ chênh lệch. Còn ${open.length} nhóm tồn chưa khớp: ${open.map(r => labels.location(r.snapshot.locationId)).join('; ')}`);
      return { scopeVersion: doc.header.scopeVersion, selectedCounts: selectedCountsOf(doc, rows), items: built, reason: v.reason };
    }}>
    <Form.List name="items">{(fields, { add, remove }) => <PlanLinesTable rows={discrepancies} allRows={rows} labels={labels} fields={fields} add={add} remove={remove}/>}</Form.List>
    <Form.Item name="reason" label="Giải trình chung" rules={requiredRule}><Input aria-label="Lý do phương án"/></Form.Item>
  </ActionForm>;
}
