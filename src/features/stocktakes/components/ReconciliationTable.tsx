import { useMemo, useState } from 'react';
import { DownOutlined, RightOutlined } from '@ant-design/icons';
import { errorText } from '@features/sales-execution';
import { Alert, Button, Checkbox, Empty, Input, Modal, Select, Table, type ColumnsType } from '@shared/ui';
import { formatQuantity } from '@shared/lib/format';
import type { ReasonCode, Stocktake, StocktakeLine } from '../api';
import { useStocktakeCommand } from '../commands';
import type { Labels } from '../labels';
import { deltaBreakdown, groupByLocation, isDifferent, isUnsettled, latestEmptyCount, reasonLabels, unitOf } from '../model';
import { DifferenceCell, LineStatusTag, ProductCell, Quantity } from './LineCells';
import { LineHistory } from './LineHistory';

type GroupRow = { kind: 'group'; key: string; locationId: string; collapsed: boolean };
type LineRow = { kind: 'line'; key: string; locationId: string; line: StocktakeLine };
type Row = GroupRow | LineRow;
type Reason = { code?: ReasonCode; note?: string };
type Dialog = 'approve' | 'approve-all' | 'recount';

const REASON_CODES = ['DAMAGED', 'LOST', 'MISPLACED', 'FOUND', 'RECORD_ERROR', 'OTHER'] as const satisfies readonly ReasonCode[];
const reasonOptions = REASON_CODES.map(value => ({ value, label: reasonLabels[value] }));

type Props = {
  doc: Stocktake;
  labels: Labels;
  /** `stock_adjustment:post` (Owner): may approve differences. Counters only read. */
  canApprove: boolean;
  /** `stocktake:create` (Owner): may send lines back for a recount. */
  canRecount: boolean;
  /** Slip created under the retired resolution-plan workflow: only "send back to counting" is possible. */
  legacy?: boolean;
};

/**
 * Owner reconciliation: every line with book, counted and difference. Lines with a difference carry a checkbox;
 * the Owner either requests a recount of the ticked lines or approves their differences (stock is updated to the
 * counted quantity). A per-line reason is an optional label; only `OTHER` needs a note.
 */
export function ReconciliationTable({ doc, labels, canApprove, canRecount, legacy = false }: Props) {
  const canDecide = canApprove || canRecount;
  const command = useStocktakeCommand();
  const [selected, setSelected] = useState<string[]>([]);
  const [reasons, setReasons] = useState<Record<string, Reason>>({});
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  // A counted line that matches the book may still look suspicious: the Owner can tick it for a recount only.
  const selectable = (line: StocktakeLine) => (legacy ? isUnsettled(line) : isDifferent(line) || (canRecount && line.status === 'MATCHED'));
  // "Select all" ticks the lines that need a decision (differences), never the matching ones.
  const selectableIds = doc.lines.filter(line => (legacy ? isUnsettled(line) : isDifferent(line))).map(line => line.snapshotId);
  // Only unsettled lines count: a tick left on a line approved meanwhile (e.g. in another tab) must not block approval.
  const chosen = useMemo(() => doc.lines.filter(line => isUnsettled(line) && selected.includes(line.snapshotId)), [doc.lines, selected]);
  // Approval only applies to ticked lines that differ; ticked matching lines are only sent to recount.
  const chosenDifferent = useMemo(() => chosen.filter(isDifferent), [chosen]);
  // The API closes every remaining matching line together with the last differing one, so approving while a matching
  // line is ticked for recount would silently settle it: approval waits until those lines are unticked or recounted.
  const approveBlocked = !legacy && chosen.length > chosenDifferent.length;
  const unsettled = useMemo(() => doc.lines.filter(isUnsettled), [doc.lines]);
  const settledCount = doc.lines.length - unsettled.length;
  // A slip whose scoped locations were all confirmed empty has no line to tick: "Duyệt tất cả" completes it and unlocks the locations.
  const emptyOnly = !legacy && doc.lines.length === 0 && doc.header.scopeLocationIds.length > 0
    && doc.header.scopeLocationIds.every(locationId => latestEmptyCount(doc.counts, locationId));
  const multiLocation = doc.header.scopeLocationIds.length > 1;

  const rows = useMemo<Row[]>(() => groupByLocation(doc.lines.map(line => ({ line, locationId: line.locationId })), doc.header.scopeLocationIds).flatMap(group => {
    const isCollapsed = collapsed.includes(group.locationId);
    const head: GroupRow[] = multiLocation ? [{ kind: 'group', key: `group-${group.locationId}`, locationId: group.locationId, collapsed: isCollapsed }] : [];
    return [...head, ...(isCollapsed ? [] : group.rows.map((row): LineRow => ({ kind: 'line', key: row.line.snapshotId, locationId: group.locationId, line: row.line })))];
  }), [doc.lines, doc.header.scopeLocationIds, collapsed, multiLocation]);

  // An unticked line drops its reason too, so a hidden "Khác" without a note cannot block "Duyệt tất cả".
  const forgetReasons = (ids: string[]) => setReasons(current => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))));
  const toggleLine = (id: string, on: boolean) => {
    setSelected(current => (on ? [...current, id] : current.filter(value => value !== id)));
    if (!on) forgetReasons([id]);
  };
  const selectAll = (on: boolean) => {
    if (!on) forgetReasons(selected);
    setSelected(on ? selectableIds : []);
  };
  const setReason = (id: string, patch: Reason) => setReasons(current => ({ ...current, [id]: { ...current[id], ...patch } }));
  const allSelected = selectableIds.length > 0 && selectableIds.every(id => selected.includes(id));
  const someSelected = selectableIds.some(id => selected.includes(id));

  const reasonOf = (id: string) => {
    const reason = reasons[id];
    return reason?.code ? { reasonCode: reason.code, ...(reason.note?.trim() ? { reasonNote: reason.note.trim() } : {}) } : {};
  };
  const missingNote = (dialog === 'approve-all' ? doc.lines : chosenDifferent).some(line => reasons[line.snapshotId]?.code === 'OTHER' && !reasons[line.snapshotId]?.note?.trim());

  const close = () => { setDialog(undefined); setError(''); };
  const submit = async () => {
    setError('');
    try {
      const base = `/stocktakes/${doc.id}`;
      const receipt = dialog === 'recount'
        ? await command.run(`${base}/recount`, { snapshotIds: chosen.map(line => line.snapshotId), ...(note.trim() ? { note: note.trim() } : {}) }, doc.version)
        : await command.run(`${base}/approve-differences`, dialog === 'approve-all'
          ? { all: true, lines: Object.keys(reasons).filter(id => reasons[id]?.code).map(id => ({ snapshotId: id, ...reasonOf(id) })) }
          : { lines: chosenDifferent.map(line => ({ snapshotId: line.snapshotId, ...reasonOf(line.snapshotId) })) }, doc.version);
      setDone(dialog === 'recount' ? 'Đã yêu cầu đếm lại; phiếu quay về bước đếm.'
        : emptyOnly ? 'Phiếu đã hoàn tất: không có chênh lệch, các vị trí đã được mở khóa.'
        : receipt.workflowStatus === 'COMPLETED' ? 'Đã duyệt chênh lệch, tồn kho đã cập nhật và phiếu hoàn tất.' : 'Đã duyệt chênh lệch, tồn kho đã cập nhật. Phiếu vẫn mở cho các dòng còn lại.');
      setSelected([]); setReasons({}); setNote(''); setDialog(undefined);
    } catch (cause) { setError(errorText(cause)); }
  };

  const toggle = (locationId: string) => setCollapsed(current => (current.includes(locationId) ? current.filter(id => id !== locationId) : [...current, locationId]));
  const group = (row: Row) => row.kind === 'group';
  const showReason = canApprove && !legacy;
  // Data columns after the optional checkbox column; a group header spans all of them.
  const span = 6;

  const groupHeader = (row: GroupRow) => <Button variant="ghost" size="small" aria-expanded={!row.collapsed} icon={row.collapsed ? <RightOutlined/> : <DownOutlined/>} onClick={() => toggle(row.locationId)}>
    <span className="font-semibold">{labels.location(row.locationId)}</span>
  </Button>;
  // The group header lives in the first column of the row and spans every column after it.
  const headerSpan = (first: boolean) => (row: Row) => (group(row) ? { colSpan: first ? span + (canDecide ? 1 : 0) : 0 } : {});

  const columns: ColumnsType<Row> = [
    ...(canDecide ? [{
      title: <Checkbox aria-label="Chọn tất cả dòng chênh lệch" checked={allSelected} indeterminate={!allSelected && someSelected} disabled={!selectableIds.length}
        onChange={event => selectAll(event.target.checked)}/>,
      width: 48, onCell: headerSpan(true),
      render: (_: unknown, row: Row) => (row.kind === 'group' ? groupHeader(row) : selectable(row.line)
        ? <Checkbox aria-label={`Chọn ${row.line.sku ?? ''} lô ${row.line.manufacturerLot ?? ''}`} checked={selected.includes(row.key)} onChange={event => toggleLine(row.key, event.target.checked)}/> : null),
    }] : []),
    {
      title: 'Mã hàng / Tên mặt hàng', onCell: headerSpan(!canDecide),
      render: (_, row) => (row.kind === 'group' ? groupHeader(row) : <ProductCell line={row.line}/>),
    },
    { title: 'Số lô', onCell: row => (group(row) ? { colSpan: 0 } : {}), render: (_, row) => (row.kind === 'line' ? <span className="block max-w-32 break-words">{row.line.manufacturerLot ?? '—'}</span> : null) },
    { title: 'Số lượng tồn', align: 'right', onCell: row => (group(row) ? { colSpan: 0 } : {}), render: (_, row) => (row.kind === 'line' ? <Quantity value={row.line.bookQtyBase} unit={unitOf(row.line)}/> : null) },
    { title: 'Số lượng thực tế', align: 'right', onCell: row => (group(row) ? { colSpan: 0 } : {}), render: (_, row) => (row.kind === 'line' ? <Quantity value={row.line.countedQtyBase} unit={unitOf(row.line)}/> : null) },
    { title: 'Chênh lệch', align: 'right', onCell: row => (group(row) ? { colSpan: 0 } : {}), render: (_, row) => (row.kind === 'line' ? <DifferenceCell diff={row.line.differenceBase} unit={unitOf(row.line)}/> : null) },
    {
      title: 'Trạng thái', onCell: row => (group(row) ? { colSpan: 0 } : {}),
      render: (_, row) => {
        if (row.kind !== 'line') return null;
        const { line } = row;
        const settledReason = line.settlement?.reasonCode;
        const reason = reasons[row.key];
        return <div className="min-w-0 space-y-1">
          <LineStatusTag line={line}/>
          {settledReason && <div className="text-sm leading-normal text-text-secondary">{reasonLabels[settledReason] ?? settledReason}</div>}
          {showReason && selected.includes(row.key) && isDifferent(line) && <>
            <Select<ReasonCode> size="small" allowClear className="w-full min-w-36" aria-label={`Lý do ${line.sku ?? ''}`} placeholder="Lý do (tùy chọn)" options={reasonOptions}
              value={reason?.code} onChange={value => setReason(row.key, { code: value })}/>
            {reason?.code === 'OTHER' && <Input size="small" aria-label={`Ghi chú lý do ${line.sku ?? ''}`} placeholder="Ghi chú (bắt buộc)" maxLength={500} value={reason.note ?? ''} status={reason.note?.trim() ? undefined : 'error'}
              onChange={event => setReason(row.key, { note: event.target.value })}/>}
          </>}
        </div>;
      },
    },
  ];

  const approveLines = dialog === 'approve-all' ? unsettled : chosenDifferent;
  // Mirrors the API: when the approved lines cover every unsettled difference, the remaining matching lines close too.
  const approvedIds = new Set(approveLines.map(line => line.snapshotId));
  const coversAllDifferences = unsettled.every(line => !isDifferent(line) || approvedIds.has(line.snapshotId));
  const matching = coversAllDifferences ? unsettled.filter(line => !isDifferent(line)).length : 0;
  const totals = deltaBreakdown(approveLines.filter(isDifferent));
  const posted = approveLines.filter(isDifferent).length;

  return <section className="min-w-0 space-y-4" aria-label="Đối chiếu chênh lệch">
    <h2 className="text-lg font-semibold">Đối chiếu chênh lệch</h2>
    {done && <Alert type="success" showIcon closable message={done} onClose={() => setDone('')}/>}
    {settledCount > 0 && unsettled.length > 0 && <Alert type="info" showIcon message={`Đã duyệt ${settledCount}/${doc.lines.length} dòng. Phiếu vẫn mở và các vị trí vẫn bị khóa cho tới khi duyệt hoặc đếm lại hết các dòng còn lại.`}/>}
    {canDecide && (
      <div className="flex flex-wrap items-center gap-2">
        {canRecount && <Button variant="outline" disabled={!chosen.length} onClick={() => setDialog('recount')}>Yêu cầu đếm lại ({chosen.length})</Button>}
        {canApprove && !legacy && <Button disabled={!chosenDifferent.length || approveBlocked} onClick={() => setDialog('approve')}>Duyệt chênh lệch ({chosenDifferent.length})</Button>}
        {canApprove && !legacy && <Button variant="outline" disabled={!unsettled.length && !emptyOnly} onClick={() => setDialog('approve-all')}>Duyệt tất cả</Button>}
        {canApprove && approveBlocked && <span role="status" className="text-sm leading-normal text-text-secondary">Bỏ chọn dòng khớp sổ hoặc dùng Yêu cầu đếm lại.</span>}
        <span className="text-sm leading-normal text-text-secondary">{legacy || !canRecount ? 'Tích các dòng chênh lệch để đếm lại hoặc duyệt.' : 'Tích các dòng chênh lệch để duyệt hoặc đếm lại; có thể tích cả dòng khớp sổ đáng ngờ để yêu cầu đếm lại.'}</span>
      </div>
    )}
    {doc.lines.length ? <Table<Row> rowKey="key" dataSource={rows} columns={columns} pagination={false} locale={{ expand: 'Xem lịch sử đếm', collapse: 'Ẩn lịch sử đếm' }}
      rowClassName={row => (row.kind === 'group' ? 'bg-bg-app' : '')}
      expandable={{ columnWidth: 56, rowExpandable: row => row.kind === 'line' && (row.line.attempts.length > 1 || !!row.line.settlement || !!row.line.recount), expandedRowRender: row => (row.kind === 'line' ? <LineHistory line={row.line}/> : null) }}/>
      : <Empty description={emptyOnly ? 'Không có dòng tồn nào: mọi vị trí đã được xác nhận trống' : 'Không có dòng tồn nào trong phạm vi'}/>}

    <Modal open={dialog === 'recount'} onCancel={close} destroyOnHidden title="Yêu cầu đếm lại"
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={close}>Hủy</Button><Button loading={command.isLoading} onClick={submit}>Yêu cầu đếm lại</Button></div>}>
      <div className="space-y-4">
        {error && <Alert type="error" showIcon message={error}/>}
        <p>Phiếu {doc.documentNo} sẽ quay về bước đếm với {chosen.length} dòng được chọn. Các lần đếm trước và khóa vị trí được giữ; tồn kho không thay đổi.</p>
        <Input.TextArea rows={3} maxLength={1000} aria-label="Ghi chú yêu cầu đếm lại" placeholder="Ghi chú cho người đếm (tùy chọn)" value={note} onChange={event => setNote(event.target.value)}/>
      </div>
    </Modal>
    <Modal open={dialog === 'approve' || dialog === 'approve-all'} onCancel={close} destroyOnHidden title={emptyOnly ? 'Hoàn tất phiếu kiểm kho' : 'Duyệt chênh lệch'}
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={close}>Hủy</Button><Button loading={command.isLoading} disabled={missingNote} onClick={submit}>{emptyOnly ? 'Hoàn tất phiếu' : 'Duyệt và cập nhật tồn kho'}</Button></div>}>
      <div className="space-y-4">
        {error && <Alert type="error" showIcon message={error}/>}
        {emptyOnly ? <Alert type="info" showIcon message="Hoàn tất phiếu: không có chênh lệch, các vị trí được mở khóa. Tồn kho không thay đổi."/> : <>
        <ul className="list-disc space-y-1 pl-6">
          <li>Số dòng có chênh lệch được duyệt: <strong>{posted}</strong>{matching > 0 && ` (cùng ${matching} dòng khớp sổ được đóng, không ghi tồn)`}.</li>
          {totals.map(total => <li key={total.unit}>
            Tổng chênh lệch: <strong>{formatQuantity(total.net, total.unit, { signed: true })}</strong>
            {` (ghi tăng ${formatQuantity(total.increase, total.unit, { signed: true })}; ghi giảm ${formatQuantity(total.decrease, total.unit, { signed: true })})`}.
          </li>)}
          {!totals.length && <li>Không có chênh lệch.</li>}
        </ul>
        <Alert type="warning" showIcon message="Tồn kho sẽ được cập nhật theo số thực tế. Thao tác ghi sổ một lần và không thể hoàn tác."/>
        </>}
        {missingNote && <Alert type="error" showIcon message="Lý do “Khác” cần có ghi chú."/>}
      </div>
    </Modal>
  </section>;
}
