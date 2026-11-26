import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DownOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import { errorText } from '@features/sales-execution';
import { Alert, Button, Table, Tag, type ColumnsType } from '@shared/ui';
import type { Count, ReasonCode, Stocktake, StocktakeLine } from '../api';
import { useStocktakeCommand } from '../commands';
import { unitChoicesOf, type CountedValue, type UnitChoice } from '../countUnits';
import type { Labels } from '../labels';
import { emptyLocationIds, groupByLocation, latestEmptyCount, unitOf } from '../model';
import { createDraftStore } from './countDrafts';
import { DiscoveredInlineForm } from './DiscoveredInlineForm';
import { ProductCell, Quantity } from './LineCells';
import { LineCountInput, LineDifference, LineMoneyDifference } from './LineCountInput';
import { LineReasonField } from './LineReasonField';

type GroupRow = { kind: 'group'; key: string; locationId: string; counted: number; total: number; collapsed: boolean };
type LineRow = { kind: 'line'; key: string; locationId: string; line: StocktakeLine };
type EmptyRow = { kind: 'empty'; key: string; locationId: string; confirmed?: Count };
type Row = GroupRow | LineRow | EmptyRow;

const COLUMN_COUNT = 5;
const NO_CONVERSIONS: NonNullable<NonNullable<Stocktake['lookups']>['conversions']> = [];
const DEFAULT_RECOUNT_REASON = 'Đếm lại theo yêu cầu của chủ cửa hàng';
/** The backend requires a reason on every attempt after the first; staff are not asked to type one. */
const SELF_CORRECTION_REASON = 'Thủ kho sửa số đếm';

type Props = { doc: Stocktake; labels: Labels; canCount: boolean };

/**
 * The count sheet: ONE table whose "Số lượng thực tế" cells are always-visible text boxes. A value is saved when the
 * box loses focus or Enter is pressed (one `POST /counts` per changed line, in order). Locations are chosen once in
 * the slip general info; with several locations the rows sit under collapsible location headers instead of repeating
 * a location column.
 */
export function CountTable({ doc, labels, canCount }: Props) {
  const command = useStocktakeCommand();
  const runRef = useRef(command.run);
  const versionRef = useRef(doc.version);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Drafts live outside React state: typing re-renders only the edited row (see LineCountInput).
  const [drafts] = useState(createDraftStore);
  // Unit chosen per line (only lines with several countable units ever write here); the base unit is the default.
  const [units] = useState(createDraftStore);
  // Unit price typed per line for the display-only money view; never sent to the API.
  const [prices] = useState(createDraftStore);
  // Last value sent per line (with the attempt count it was sent against): Enter followed by blur must not send the
  // same count twice before the refetch arrives, yet a later identical re-count after a new Owner request is allowed.
  const sent = useRef<Record<string, { value: string; attempts: number }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [reasonErrors, setReasonErrors] = useState<Record<string, string>>({});
  const [reasonSaving, setReasonSaving] = useState<Record<string, boolean>>({});
  // Attempt count a line had when a new count was sent: its reason waits for the refetch that names the new count.
  const [countPending, setCountPending] = useState<Record<string, number>>({});
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [discovery, setDiscovery] = useState<string>();
  const [failure, setFailure] = useState('');

  useEffect(() => { versionRef.current = Math.max(versionRef.current, doc.version); }, [doc.version]);
  useEffect(() => { runRef.current = command.run; });

  const recountAfter = useMemo(() => new Map((doc.header.recountLines ?? []).map(row => [row.snapshotId, row.afterAttemptNo])), [doc.header.recountLines]);
  const recounting = recountAfter.size > 0;
  const multiLocation = doc.header.scopeLocationIds.length > 1;
  const corrected = useMemo(() => new Set(doc.counts.flatMap(count => (count.correctsEmptyCountId ? [count.correctsEmptyCountId] : []))), [doc.counts]);

  // Countable units per line: the base unit plus the product's current conversions (Thùng + Viên ...).
  const conversions = doc.lookups?.conversions ?? NO_CONVERSIONS;
  const choicesByLine = useMemo(() => new Map<string, UnitChoice[]>(doc.lines.map(line => [line.snapshotId, unitChoicesOf(line, conversions)])), [doc.lines, conversions]);

  const rows = useMemo<Row[]>(() => {
    const empties = new Set(emptyLocationIds(doc));
    const lineRows: LineRow[] = doc.lines.map(line => ({ kind: 'line', key: line.snapshotId, locationId: line.locationId, line }));
    const emptyRows: EmptyRow[] = [...empties].map(locationId => ({ kind: 'empty', key: `empty-${locationId}`, locationId, confirmed: latestEmptyCount(doc.counts, locationId) }));
    return groupByLocation([...lineRows, ...emptyRows], doc.header.scopeLocationIds).flatMap(group => {
      const lines = group.rows.filter((row): row is LineRow => row.kind === 'line');
      const counted = lines.filter(row => row.line.attemptCount > 0).length + group.rows.filter(row => row.kind === 'empty' && row.confirmed).length;
      const isCollapsed = collapsed.includes(group.locationId);
      const head: GroupRow[] = multiLocation ? [{ kind: 'group', key: `group-${group.locationId}`, locationId: group.locationId, counted, total: group.rows.length, collapsed: isCollapsed }] : [];
      return [...head, ...(isCollapsed ? [] : group.rows)];
    });
  }, [doc, collapsed, multiLocation]);

  const docId = doc.id;
  const save = useCallback((line: StocktakeLine, counted: CountedValue, recountReason: string) => {
    const value = counted.total;
    const id = line.snapshotId;
    const previous = sent.current[id];
    if (previous && previous.value === value && previous.attempts === line.attemptCount) return;
    const payload = { targetType: 'STOCK', snapshotId: id, countedQtyBase: value, ...(counted.entries ? { quantityEntries: counted.entries } : {}), ...(line.attemptCount > 0 ? { previousCountId: line.latestCountId, recountReason } : {}) };
    sent.current[id] = { value, attempts: line.attemptCount };
    setSaving(current => ({ ...current, [id]: true }));
    setCountPending(current => ({ ...current, [id]: line.attemptCount }));
    // A new count needs a new reason: an error about the previous one no longer applies.
    setReasonErrors(current => ({ ...current, [id]: '' }));
    queue.current = queue.current.then(async () => {
      try {
        const receipt = await runRef.current(`/stocktakes/${docId}/counts`, payload, versionRef.current);
        versionRef.current = receipt.version;
        setErrors(current => ({ ...current, [id]: '' }));
      } catch (error) {
        delete sent.current[id];
        setCountPending(current => { const next = { ...current }; delete next[id]; return next; });
        setErrors(current => ({ ...current, [id]: errorText(error) }));
      } finally {
        setSaving(current => ({ ...current, [id]: false }));
      }
    });
  }, [docId]);

  // The counter's reason for the newest count of a differing line; queued behind count saves so versions stay ordered.
  const saveReason = useCallback((line: StocktakeLine, reasonCode: ReasonCode, reasonNote?: string) => {
    const id = line.snapshotId;
    const payload = { snapshotId: id, countId: line.latestCountId, reasonCode, ...(reasonNote ? { reasonNote } : {}) };
    setReasonSaving(current => ({ ...current, [id]: true }));
    queue.current = queue.current.then(async () => {
      try {
        const receipt = await runRef.current(`/stocktakes/${docId}/count-reason`, payload, versionRef.current);
        versionRef.current = receipt.version;
        setReasonErrors(current => ({ ...current, [id]: '' }));
      } catch (error) {
        setReasonErrors(current => ({ ...current, [id]: errorText(error) }));
      } finally {
        setReasonSaving(current => ({ ...current, [id]: false }));
      }
    });
  }, [docId]);

  const confirmEmpty = useCallback((locationId: string, previous?: Count) => {
    setFailure('');
    queue.current = queue.current.then(async () => {
      try {
        const receipt = await runRef.current(`/stocktakes/${docId}/counts`, {
          targetType: 'EMPTY_LOCATION', locationId, countedQtyBase: '0',
          ...(previous ? { previousCountId: previous.id, recountReason: 'Xác nhận lại vị trí trống' } : {}),
        }, versionRef.current);
        versionRef.current = receipt.version;
      } catch (error) { setFailure(errorText(error)); }
    });
  }, [docId]);

  const toggle = useCallback((locationId: string) => setCollapsed(current => (current.includes(locationId) ? current.filter(id => id !== locationId) : [...current, locationId])), []);

  const correctionOf = useCallback((locationId: string) => {
    const latest = latestEmptyCount(doc.counts, locationId);
    return latest && !corrected.has(latest.id) ? { emptyCountId: latest.id, locationId } : undefined;
  }, [doc.counts, corrected]);

  const columns = useMemo<ColumnsType<Row>>(() => {
    const editable = (line: StocktakeLine) => canCount && line.status !== 'SETTLED' && (!recounting || recountAfter.has(line.snapshotId));
    return [
      {
        title: 'Mã hàng / Tên mặt hàng',
        onCell: row => (row.kind === 'group' ? { colSpan: COLUMN_COUNT } : row.kind === 'empty' ? { colSpan: COLUMN_COUNT - 1 } : {}),
        render: (_, row) => {
          if (row.kind === 'group') return <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <Button variant="ghost" size="small" aria-expanded={!row.collapsed} icon={row.collapsed ? <RightOutlined/> : <DownOutlined/>} onClick={() => toggle(row.locationId)}>
              <span className="font-semibold">{labels.location(row.locationId)}</span>
              <span className="font-normal text-text-secondary"> · đã đếm {row.counted}/{row.total}</span>
            </Button>
            {canCount && <Button size="small" variant="outline" leftIcon={<PlusOutlined/>} onClick={() => setDiscovery(row.locationId)}>Hàng phát hiện ngoài sổ</Button>}
          </div>;
          if (row.kind === 'empty') return <div className="flex flex-wrap items-center gap-2">
            <span>Vị trí không có hàng trong sổ</span>
            {row.confirmed ? <Tag color="success">Đã xác nhận trống (lần {row.confirmed.attemptNo})</Tag> : <Tag>Chưa xác nhận</Tag>}
          </div>;
          return <ProductCell line={row.line}/>;
        },
      },
      { title: 'Số lô', onCell: row => (row.kind === 'line' ? {} : { colSpan: 0 }), render: (_, row) => (row.kind === 'line' ? <span className="block max-w-32 break-words">{row.line.manufacturerLot ?? '—'}</span> : null) },
      {
        title: 'Số lượng tồn', align: 'right', onCell: row => (row.kind === 'line' ? {} : { colSpan: 0 }),
        render: (_, row) => (row.kind === 'line' ? <Quantity value={row.line.bookQtyBase} unit={unitOf(row.line)}/> : null),
      },
      {
        title: 'Số lượng thực tế', onCell: row => (row.kind === 'group' ? { colSpan: 0 } : {}),
        render: (_, row) => {
          if (row.kind === 'group') return null;
          // During a recount only the correction stays open: re-confirming empty locations is not part of a recount.
          if (row.kind === 'empty') return canCount
            ? <div className="flex flex-wrap gap-2">
              {!recounting && <Button size="small" onClick={() => confirmEmpty(row.locationId, row.confirmed)}>{row.confirmed ? 'Xác nhận lại trống' : 'Xác nhận vị trí trống'}</Button>}
              {row.confirmed && correctionOf(row.locationId) && <Button size="small" variant="link" onClick={() => setDiscovery(row.locationId)}>Sửa bằng hàng phát hiện</Button>}
            </div>
            : null;
          const { line } = row;
          const id = line.snapshotId;
          const after = recountAfter.get(id);
          const pendingRecount = after !== undefined && line.attemptCount <= after;
          const defaultReason = pendingRecount ? line.recount?.note?.trim() || DEFAULT_RECOUNT_REASON : SELF_CORRECTION_REASON;
          return <LineCountInput line={line} store={drafts} units={units} choices={choicesByLine.get(id) ?? [{ code: '', name: unitOf(line) ?? '', factor: '1' }]} editable={editable(line)} pendingRecount={pendingRecount}
            defaultReason={defaultReason} saving={!!saving[id]} error={errors[id] ?? ''} onSave={save}/>;
        },
      },
      {
        title: 'Chênh lệch', align: 'right', onCell: row => (row.kind === 'line' ? {} : { colSpan: 0 }),
        render: (_, row) => (row.kind === 'line' ? <div className="space-y-2">
          <LineDifference line={row.line} store={drafts} units={units} choices={choicesByLine.get(row.key) ?? [{ code: '', name: unitOf(row.line) ?? '', factor: '1' }]}/>
          <LineMoneyDifference line={row.line} store={drafts} units={units} prices={prices}
            choices={choicesByLine.get(row.key) ?? [{ code: '', name: unitOf(row.line) ?? '', factor: '1' }]} editable={editable(row.line)}/>
          {/* Any unsettled differing line takes a reason, also outside a recount: the reconcile rule covers every one of them. */}
          <LineReasonField key={row.line.latestCountId ?? 'none'} line={row.line} editable={canCount && !row.line.settlement}
            saving={!!reasonSaving[row.key] || !!saving[row.key] || countPending[row.key] === row.line.attemptCount} error={reasonErrors[row.key] ?? ''} onSave={saveReason}/>
        </div> : null),
      },
    ];
  }, [correctionOf, labels, canCount, recounting, recountAfter, drafts, units, prices, choicesByLine, saving, errors, save, confirmEmpty, toggle, reasonSaving, reasonErrors, saveReason, countPending]);

  const single = doc.header.scopeLocationIds[0];
  return <div className="min-w-0 space-y-4">
    <Alert type="info" showIcon message="Đơn giá và chênh lệch tiền chỉ để ước tính tại máy theo đơn vị gốc; không gửi hoặc lưu vào hệ thống."/>
    {recounting && <Alert type="info" showIcon message={`Đang đếm lại ${recountAfter.size} dòng theo yêu cầu của chủ cửa hàng. Chỉ các dòng này nhận kết quả mới; hàng mới tìm thấy ngoài sổ vẫn ghi nhận được.`}/>}
    {failure && <Alert type="error" showIcon message={failure}/>}
    {/* Stock found during a recount is new and accepted by the API, so discovery stays open then too. */}
    {!multiLocation && canCount && single && <div className="flex justify-end">
      <Button size="small" variant="outline" leftIcon={<PlusOutlined/>} onClick={() => setDiscovery(single)}>Hàng phát hiện ngoài sổ</Button>
    </div>}
    <Table<Row> rowKey="key" dataSource={rows} columns={columns} pagination={false} scroll={{ x: 'max-content' }}
      rowClassName={row => (row.kind === 'group' ? 'bg-bg-app' : '')}
      locale={{ emptyText: 'Phạm vi này chưa có vị trí hoặc dòng tồn cần đếm' }}/>
    {discovery && <DiscoveredInlineForm key={discovery} doc={doc} locationId={discovery} labels={labels} correction={correctionOf(discovery)}
      onDone={() => setDiscovery(undefined)} onCancel={() => setDiscovery(undefined)}/>}
  </div>;
}
