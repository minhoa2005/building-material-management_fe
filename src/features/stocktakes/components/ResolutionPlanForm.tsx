import { useMemo } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { ActionForm } from '@features/sales-execution';
import { Alert, Button, Form, Input, Select, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Stocktake } from '../api';
import { absDecimal, compareDecimal, isNegativeDecimal } from '../decimal';
import type { Labels } from '../labels';
import { actionLabels, ownerLabels, qualityLabels, selectedCountsOf, type ReconRow } from '../model';
import { counterparts, coverage, suggestLines, type ActionKind, type PlanLine } from '../resolutionPlan';
import { quantityRules } from './CountForms';
import { requiredRule } from './PlanFields';

type Props = { doc: Stocktake; rows: ReconRow[]; labels: Labels };
type Field = { key: number; name: number };

const signed = (diff: string) => (diff.startsWith('-') ? diff : `+${diff}`);
const describe = (row: ReconRow) => `${qualityLabels[row.snapshot.qualityStatus] ?? row.snapshot.qualityStatus} · ${ownerLabels[row.snapshot.ownerType] ?? row.snapshot.ownerType}`;

/** Editable plan lines as a table: one row per line, pre-filled from the discrepancies. */
function PlanLinesTable({ rows, labels, fields, add, remove }: { rows: ReconRow[]; labels: Labels; fields: Field[]; add: (line: PlanLine) => void; remove: (index: number) => void }) {
  const form = Form.useFormInstance();
  const lines = (Form.useWatch('items', form) as PlanLine[] | undefined) ?? [];
  const byId = useMemo(() => new Map(rows.map(row => [row.snapshot.id, row])), [rows]);
  const handled = coverage(lines);
  const unit = (row?: ReconRow) => row?.snapshot.baseUnitSnapshot ?? '';
  const groupLabel = (row: ReconRow) => `${labels.location(row.snapshot.locationId)} · ${describe(row)} · lệch ${signed(row.diff ?? '0')}`;

  const moving = lines.some(line => line?.actionKind === 'RECLASS' || line?.actionKind === 'RELOCATE');
  const columns: ColumnsType<Field> = [
    {
      title: 'Nhóm tồn lệch',
      width: 360,
      render: (_, field) => {
        const row = byId.get(lines[field.name]?.snapshotId ?? '');
        return row
          ? <div className="min-w-0 space-y-1 leading-normal">
            {/* Registers the fixed group so it is part of the submitted values. */}
            <Form.Item name={[field.name, 'snapshotId']} hidden noStyle><Input/></Form.Item>
            <div className="font-medium">{labels.location(row.snapshot.locationId)}</div>
            <div className="text-sm text-text-secondary">{labels.lot(row.snapshot.batchId)} · {describe(row)}</div>
          </div>
          : <Form.Item name={[field.name, 'snapshotId']} rules={requiredRule} className="mb-0">
            <Select aria-label="Nhóm tồn lệch" showSearch optionFilterProp="label" placeholder="Chọn nhóm tồn lệch" className="w-72"
              options={rows.map(r => ({ value: r.snapshot.id, label: `${groupLabel(r)} · ${labels.lot(r.snapshot.batchId)}` }))}/>
          </Form.Item>;
      },
    },
    {
      title: 'Chênh lệch',
      align: 'right',
      render: (_, field) => {
        const row = byId.get(lines[field.name]?.snapshotId ?? '');
        return row?.diff ? <span className="whitespace-nowrap tabular-nums">{signed(row.diff)} {unit(row)}</span> : '—';
      },
    },
    {
      title: 'Cách xử lý',
      render: (_, field) => {
        const row = byId.get(lines[field.name]?.snapshotId ?? '');
        return <Form.Item name={[field.name, 'actionKind']} rules={requiredRule} className="mb-0">
          <Select aria-label="Cách xử lý" className="w-48"
            onChange={(kind: ActionKind) => form.setFieldValue(['items', field.name, 'otherSnapshotId'], row ? counterparts(row, kind, rows)[0]?.snapshot.id : undefined)}
            options={Object.entries(actionLabels).map(([value, label]) => {
              const unavailable = value !== 'DELTA' && (!row || !counterparts(row, value as ActionKind, rows).length);
              return { value, label: unavailable ? `${label} (không có nhóm phù hợp)` : label, disabled: unavailable };
            })}/>
        </Form.Item>;
      },
    },
    ...(!moving ? [] : [{
      title: 'Chuyển sang / nhận từ',
      render: (_: unknown, field: Field) => {
        const line = lines[field.name];
        const row = byId.get(line?.snapshotId ?? '');
        if (!row || !line?.actionKind || line.actionKind === 'DELTA') return <span className="text-text-secondary">—</span>;
        const short = isNegativeDecimal(row.diff ?? '0');
        return <Form.Item name={[field.name, 'otherSnapshotId']} rules={requiredRule} className="mb-0">
          <Select aria-label="Nhóm đối ứng" className="w-64" placeholder={short ? 'Chuyển sang nhóm' : 'Nhận từ nhóm'}
            options={counterparts(row, line.actionKind, rows).map(other => ({ value: other.snapshot.id, label: `${short ? 'Sang' : 'Từ'} ${groupLabel(other)}` }))}/>
        </Form.Item>;
      },
    }]),
    {
      title: 'Số lượng xử lý',
      render: (_, field) => <Form.Item name={[field.name, 'qtyBase']} rules={quantityRules} className="mb-0">
        <Input inputMode="decimal" aria-label="Số lượng xử lý" className="w-28" suffix={unit(byId.get(lines[field.name]?.snapshotId ?? '')) || undefined}/>
      </Form.Item>,
    },
    {
      title: <span className="sr-only">Thao tác</span>,
      align: 'center',
      render: (_, field) => <Button variant="ghost" size="sm" icon={<DeleteOutlined/>} aria-label="Bỏ dòng"
        onClick={() => remove(field.name)}/>,
    },
  ];

  // A row is fully handled when its lines (moves count on both sides) add up to its discrepancy.
  const status = rows.map(row => ({ row, done: handled.get(row.snapshot.id) ?? '0', need: absDecimal(row.diff ?? '0') }));
  const open = status.filter(s => compareDecimal(s.done, s.need) !== 0);

  return <div className="space-y-4">
    <Table<Field> rowKey="key" dataSource={fields} columns={columns} pagination={false}
      locale={{ emptyText: 'Chưa có dòng xử lý. Bấm "Thêm dòng xử lý".' }}/>
    <Button type="default" icon={<PlusOutlined/>} onClick={() => add({ actionKind: 'DELTA' })}>Thêm dòng xử lý</Button>
    {open.length
      ? <Alert type="warning" showIcon message={`Còn ${open.length} nhóm tồn chưa xử lý khớp chênh lệch — chưa gửi được phương án`}
        description={<ul className="space-y-1">
          {open.map(s => <li key={s.row.snapshot.id} className="tabular-nums">
            {labels.location(s.row.snapshot.locationId)} · {labels.lot(s.row.snapshot.batchId)} · {describe(s.row)}: đã xử lý {s.done}/{s.need} {unit(s.row)}
            {compareDecimal(s.done, s.need) > 0 && <Tag className="ml-2">Vượt chênh lệch</Tag>}
          </li>)}
        </ul>}/>
      : <Alert type="success" showIcon message="Mọi chênh lệch đã có cách xử lý đủ số lượng."/>}
  </div>;
}

/** Staff proposes how every discrepancy is resolved (DELTA / RECLASS / RELOCATE). */
export function ResolutionPlanForm({ doc, rows, labels }: Props) {
  const discrepancies = useMemo(() => rows.filter(r => r.diff), [rows]);
  const initial = useMemo(() => ({ reason: '', items: suggestLines(discrepancies) }), [discrepancies]);
  const counts = useMemo(() => new Map(selectedCountsOf(doc, rows).map(c => [c.snapshotId, c.countId])), [doc, rows]);

  const buildItem = (line: PlanLine) => {
    const row = discrepancies.find(r => r.snapshot.id === line.snapshotId);
    if (!row?.diff || !line.qtyBase || !line.actionKind) throw new Error('Mỗi dòng cần chọn nhóm tồn lệch, cách xử lý và số lượng');
    if (compareDecimal(line.qtyBase, '0') <= 0) throw new Error('Số lượng xử lý phải lớn hơn 0');
    if (compareDecimal(line.qtyBase, absDecimal(row.diff)) > 0) throw new Error('Lượng điều chỉnh vượt chênh lệch của nhóm tồn');
    if (line.actionKind === 'DELTA') {
      const countId = counts.get(row.snapshot.id);
      if (!countId) throw new Error('Nhóm tồn chưa có lần đếm được chọn');
      return { snapshotId: row.snapshot.id, countId, actionKind: 'DELTA', qtyBase: line.qtyBase, deltaQty: `${isNegativeDecimal(row.diff) ? '-' : ''}${line.qtyBase}` };
    }
    const other = counterparts(row, line.actionKind, discrepancies).find(r => r.snapshot.id === line.otherSnapshotId);
    if (!other?.diff) throw new Error('Chọn nhóm tồn đối ứng phù hợp cho dòng đổi chất lượng/vị trí');
    if (compareDecimal(line.qtyBase, absDecimal(other.diff)) > 0) throw new Error('Lượng chuyển vượt chênh lệch của nhóm tồn đối ứng');
    // Stock moves from the group that is short (negative difference) to the group with the surplus.
    const [from, to] = isNegativeDecimal(row.diff) ? [row, other] : [other, row];
    const countId = counts.get(from.snapshot.id);
    if (!countId || !from.snapshot.sourceBalanceId || !to.snapshot.sourceBalanceId) throw new Error('Nhóm tồn chưa có số dư nguồn để chuyển');
    return { snapshotId: from.snapshot.id, countId, actionKind: line.actionKind, qtyBase: line.qtyBase, fromBalanceId: from.snapshot.sourceBalanceId, toBalanceId: to.snapshot.sourceBalanceId };
  };

  return <ActionForm key={`${doc.version}`} title="Gửi phương án xử lý chênh lệch" url={`/stocktakes/${doc.id}/resolution-plans`} version={doc.version} initial={initial}
    prepare={v => {
      const items = (v.items as PlanLine[] | undefined) ?? [];
      if (!items.length) throw new Error('Cần ít nhất một dòng xử lý');
      const built = items.map(buildItem);
      // Close refuses opposite adjustments of one lot and owner: those must be a quality or location change.
      const signs = new Map<string, Set<boolean>>();
      for (const line of items.filter(l => l.actionKind === 'DELTA')) {
        const row = discrepancies.find(r => r.snapshot.id === line.snapshotId);
        if (!row?.diff) continue;
        const group = `${row.snapshot.batchId}:${row.snapshot.ownerType}:${row.snapshot.ownerId ?? ''}`;
        signs.set(group, (signs.get(group) ?? new Set()).add(isNegativeDecimal(row.diff)));
        if (signs.get(group)!.size > 1) throw new Error(`Cùng lô ${labels.lot(row.snapshot.batchId)} có cả điều chỉnh tăng và giảm. Hãy dùng Đổi chất lượng hoặc Đổi vị trí cho phần bù nhau.`);
      }
      // An approved plan cannot be replaced, so an incomplete one would block closing: refuse it here.
      const handled = coverage(items);
      const open = discrepancies.filter(r => compareDecimal(handled.get(r.snapshot.id) ?? '0', absDecimal(r.diff ?? '0')) !== 0);
      if (open.length) throw new Error(`Phương án phải xử lý đủ toàn bộ chênh lệch. Còn ${open.length} nhóm tồn chưa khớp: ${open.map(r => labels.location(r.snapshot.locationId)).join('; ')}`);
      return { scopeVersion: doc.header.scopeVersion, selectedCounts: selectedCountsOf(doc, rows), items: built, reason: v.reason };
    }}>
    <Alert type="info" showIcon message="Hệ thống đã gợi ý sẵn cách xử lý cho từng chênh lệch: các cặp lệch bù nhau cùng lô (ví dụ 2 viên đạt thiếu, 2 viên vỡ thừa) được ghép thành đổi chất lượng hoặc đổi vị trí; phần còn lại là điều chỉnh tăng/giảm. Kiểm tra, sửa nếu cần rồi ghi lý do."/>
    <Form.List name="items">{(fields, { add, remove }) => <PlanLinesTable rows={discrepancies} labels={labels} fields={fields} add={add} remove={remove}/>}</Form.List>
    <Form.Item name="reason" label="Lý do / giải trình" rules={requiredRule}><Input aria-label="Lý do phương án"/></Form.Item>
  </ActionForm>;
}
