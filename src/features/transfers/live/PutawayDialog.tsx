import { PutawayLocationField } from './PutawayLocationField';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { fitsSlot, putawayFit } from '@shared/lib/rackFit';
import { commandConflict } from '@shared/lib/commandReceipt';
import { formatDateTimeVi } from '@shared/lib/format';
import { useAccessibleHref } from '@app/useAccessibleHref';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckOutlined, DeleteOutlined, InboxOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Select, Table, TableSkeleton, Tooltip } from '@shared/ui';
import { useUomCatalog } from '@shared/lib/useUnitName';
import { formatCartons, PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { quantityUnits } from '@features/return-workflows/quantity';
import type { DestinationReservation, ReservationReleaseReason } from './api';
import { useConfirmPutawayTaskMutation, useReservePutawayDestinationsMutation, usePutawaySuggestionsQuery, useReleasePutawayReservationMutation,
  usePutawayLocationsQuery, useTransferPutawayTaskQuery, usePutawayActivityQuery } from './putawayApi';
import { fromUnits, pickerAdvice, putawayDestinations, putawayGroups, rowQtyText, rowUnit, withQtyText, withUnit, type PutawayUnit, RELEASE_REASONS, type Allocation, type PutawayGroup } from './putawayAllocation';

export { putawayDestinations, putawayGroups, type Allocation, type PutawayGroup } from './putawayAllocation';

type PutawayTaskRef = { id: string; documentNo: string };
/** 10/12/2026: one table row per chosen location; the product cells span the rows of their group. */
type PutawayRow = { key: string; group: PutawayGroup; groupNo: number; row?: Allocation; index: number; span: number; last: boolean };
const spanned = (record: PutawayRow) => ({ rowSpan: record.span });
const errorText = (cause: unknown) => (cause as { data?: { message?: string } })?.data?.message || 'Không cất được hàng. Kiểm tra và thử lại.';
/** 09/12/2026: a putaway task stays workable until every good quantity is stored (OPEN, then PARTIAL). */
export const putawayOpenStatus = (status?: string) => status === 'OPEN' || status === 'PARTIAL';
const STATUS_TEXT: Record<string, string> = { OPEN: 'Chờ cất', PARTIAL: 'Đã cất một phần', CONFIRMED: 'Đã cất', CANCELLED: 'Đã hủy' };

/** 30/11/2026: putaway from the transfer detail page; shows the received goods and lets the user pick one or more storage bins per row. */
export function PutawayDialog({ tasks, open, onClose, onDone }: {
  tasks: PutawayTaskRef[]; open: boolean; onClose: () => void; onDone: () => void;
}) {
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? '');
  const activeId = tasks.some(task => task.id === taskId) ? taskId : tasks[0]?.id ?? '';
  return <Dialog open={open} onClose={onClose} title={<span className="flex items-center gap-2"><InboxOutlined aria-hidden />Cất hàng</span>} width={980} destroyOnHidden>
    {tasks.length > 1 && <label className="mb-4 block space-y-2">
      <span className="block text-xs font-semibold text-text-main">Lệnh cất hàng</span>
      <Select aria-label="Lệnh cất hàng" className="w-full" value={activeId} onChange={value => setTaskId(value as string)}
        options={tasks.map(task => ({ value: task.id, label: task.documentNo }))} />
    </label>}
    {activeId && <PutawayTaskForm key={activeId} id={activeId} onClose={onClose} onDone={onDone} />}
  </Dialog>;
}

export function PutawayTaskForm({ id, onClose, onDone }: { id: string; onClose?: () => void; onDone?: () => void }) {
  const navigate = useNavigate();
  const accessibleHref = useAccessibleHref();
  const [review, setReview] = useState(false);
  const {name: packagingName} = usePackagingUnit();
  const { unitName } = useUomCatalog();

  const query = useTransferPutawayTaskQuery(id);
  const task = query.currentData;
  const workable = putawayOpenStatus(task?.status) && task?.requestStatus === 'POSTED';
  const activity = usePutawayActivityQuery(id, { skip: !task || !!onClose });
  const options = usePutawayLocationsQuery(task?.warehouseId || '', { skip: !task || !workable });
  const [confirm, state] = useConfirmPutawayTaskMutation();
  const [reserve, reserving] = useReservePutawayDestinationsMutation();
  // 10/12/2026: the recommendation feeds every location picker (no separate "Gợi ý vị trí" button) (groups Gợi ý / Vị trí khác / Không phù hợp, load notes).
  const advice = usePutawaySuggestionsQuery({ id: task?.id ?? '' }, { skip: !task || !workable });
  const [releaseOne, releasing] = useReleasePutawayReservationMutation();
  const [releaseFor, setReleaseFor] = useState<DestinationReservation>();
  const [releaseReason, setReleaseReason] = useState<ReservationReleaseReason>('PLAN_CHANGED');
  const [releaseNote, setReleaseNote] = useState('');
  const retry = useRetryableCommand();
  const [edited, setEdited] = useState<Record<string, Allocation[]>>({});
  const [error, setError] = useState('');
  /** Allocation row whose 3D map is open, e.g. after "Chọn ô khác" on a warning. */
  const [mapFor, setMapFor] = useState<string>();
  const locked = state.isLoading || reserving.isLoading || releasing.isLoading || retry.uncertain;
  const locations = (options.currentData?.locations || []).filter(row => row.locationType === 'STORAGE' && row.isActive);
  // The group's base unit is only displayed (labels, messages), so it carries the catalogue name instead of the code.
  const groups = task ? putawayGroups(task.lines).map(group => ({ ...group, baseUnit: unitName(group.baseUnit) })) : [];
  /** Product size of a group; its base unit is the catalogue name, used only in capacity messages. */
  const dimensionsOf = (group: PutawayGroup) => group.lines[0]?.productDimensions && { ...group.lines[0].productDimensions, baseUnit: group.baseUnit };
  const waiting = (group: PutawayGroup) => (quantityUnits(group.total) ?? 0n) > 0n;
  // 09/12/2026: every active storage location is offered; stock already there (any product or lot) only uses volume.
  const slotsOf=(_group:PutawayGroup)=>locations;
  const allocationsOf = (group: PutawayGroup): Allocation[] => edited[group.key]
    ?? [{ key: group.key, qtyBase: group.total }];
  const allocations = Object.fromEntries(groups.map(group => [group.key, allocationsOf(group)]));
  const chosen = (group: PutawayGroup) => waiting(group) ? allocations[group.key].filter(row => row.locationId) : [];
  const fitWarnings = workable ? groups.flatMap(group => chosen(group).flatMap(row => {
    const found = putawayFit(slotsOf(group).find(slot => slot.id === row.locationId), Number(row.qtyBase), Number(group.piecesPerCarton), dimensionsOf(group), row.measuredLoad);
    return found ? [found] : [];
  })) : [];
  if (query.isError) return <Alert type="error" title="Không tải được lệnh cất hàng." />;
  if (!task) return <TableSkeleton rows={2} columns={5} ariaLabel="Đang tải lệnh cất hàng" />;
  const setRows = (group: PutawayGroup, rows: Allocation[]) => setEdited(current => ({ ...current, [group.key]: rows }));
  const handleError = async (cause: unknown) => {
    if (!commandConflict(cause)) { setError(errorText(cause)); return; }
    setReview(false);
    setReleaseFor(undefined);
    setEdited({});
    await query.refetch();
    setError('Lệnh vừa thay đổi. Kiểm tra lượng còn lại và chọn lại vị trí trước khi xác nhận.');
  };
  const submit = async () => {
    const result = retry.uncertain ? undefined : putawayDestinations(groups, allocations, packagingName);
    if (result && 'error' in result) { setError(result.error); return; }
    setError('');
    try {
      await retry.run('putaway', () => ({ id: task.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
        destinations: result?.destinations ?? [] } }), payload => confirm(payload).unwrap());
      setReview(false);
      setEdited({});
      if (onDone) onDone();
    } catch (cause) { await handleError(cause); }
  };
  /**
   * 09/12/2026 (Phase 5E): hold the chosen bins so other putaway tasks cannot take the room before this one is
   * stored. The server rechecks volume and load; a new hold replaces the previous one, an empty list releases it.
   */
  const hold = async (release = false) => {
    const result = release ? { destinations: [] } : putawayDestinations(groups, allocations, packagingName);
    if (!retry.uncertain && 'error' in result) { setError(result.error); return; }
    setError('');
    try {
      await retry.run('hold', () => ({ id: task.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
        destinations: 'error' in result ? [] : result.destinations.map(({ receiptLineId, locationId, qtyBase }) => ({ receiptLineId, locationId, qtyBase })) } }),
        payload => reserve(payload).unwrap());
    } catch (cause) { await handleError(cause); }
  };
  const held = (task.destinationReservations ?? []).filter(row => row.status === 'ACTIVE' && new Date(row.expiresAt) > new Date());
  /** 09/12/2026: release one reservation with a reason; the server refuses one already used or closed. */
  const releaseHeld = async () => {
    if (!releaseFor) return;
    if (releaseReason === 'OTHER' && !releaseNote.trim()) { setError('Nhập lý do khi chọn "Lý do khác".'); return; }
    setError('');
    try {
      await retry.run('release', () => ({ id: task.id, reservationId: releaseFor.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
        reasonCode: releaseReason, ...(releaseNote.trim() && { note: releaseNote.trim() }) } }), payload => releaseOne(payload).unwrap());
      setReleaseFor(undefined); setReleaseNote(''); setReleaseReason('PLAN_CHANGED');
    } catch (cause) { await handleError(cause); }
  };
  const heldLabel = (row: DestinationReservation) => {
    const group = groups.find(item => item.lines.some(line => line.receiptLineId === row.receiptLineId));
    const left = fromUnits((quantityUnits(row.reservedQtyBase) ?? 0n) - (quantityUnits(row.consumedQtyBase) ?? 0n));
    return `${locations.find(slot => slot.id === row.locationId)?.code ?? 'Ô'} · ${group ? cartons(group, left) : left}`;
  };
  const pickOther = (locationId: string) => setMapFor(Object.values(allocations).flat().find(row => row.locationId === locationId)?.key);
  const open = workable;
  const receiptHref = accessibleHref('/receipts/' + encodeURIComponent(task.receiptId));
  const allocationCheck = putawayDestinations(groups, allocations, packagingName);
  const binsReady = groups.every(group => chosen(group).every(row => {
    const slot = slotsOf(group).find(location => location.id === row.locationId);
    return slot && !slot.lockedByStocktake && fitsSlot(slot, Number(row.qtyBase), Number(group.piecesPerCarton), dimensionsOf(group), row.measuredLoad);
  }));
  const cartons = (group: PutawayGroup, qty: string) => formatCartons(qty, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName);
  /** Locations already stored for a group, on one line: "K01-T01-O01 6 Hộp, K01-T01-O02 4 Hộp". */
  const placedText = (group: PutawayGroup) => {
    const byBin = new Map<string, { label: string; units: bigint }>();
    for (const row of group.lines.flatMap(line => line.placements ?? [])) {
      const units = (byBin.get(row.locationId)?.units ?? 0n) + (quantityUnits(row.qtyBase) ?? 0n);
      byBin.set(row.locationId, { label: row.locationLabel ?? row.locationId, units });
    }
    return [...byBin.values()].map(({ label, units }) => `${label} ${cartons(group, fromUnits(units))}`).join(', ');
  };
  const updateRow = (group: PutawayGroup, row: Allocation, next: Allocation) => setRows(group, allocations[group.key].map(item => (item.key === row.key ? next : item)));
  const placedNow = (group: PutawayGroup) => allocations[group.key].filter(row => row.locationId)
    .reduce<bigint>((sum, row) => sum + (quantityUnits(row.qtyBase.trim()) ?? 0n), 0n);
  const tableRows: PutawayRow[] = groups.flatMap((group, groupIndex) => {
    const rows: (Allocation | undefined)[] = workable && waiting(group) ? allocations[group.key] : [undefined];
    return rows.map((row, index) => ({ key: row?.key ?? group.key, group, groupNo: groupIndex + 1, row, index, span: index ? 0 : rows.length, last: index === rows.length - 1 }));
  });
  const content = <div className="space-y-4">
    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1">
      {([['Lệnh cất', task.documentNo], ['Phiếu nhận', task.receiptNo], ['Kho đích', task.warehouseLabel || 'Không còn trong danh mục']] as const).map(([term, value]) =>
        <div key={term} className="flex gap-1"><dt className="text-text-secondary">{term}:</dt><dd className="m-0 font-medium text-text-main">{value}</dd></div>)}
    </dl>
    {open && <p className="m-0 text-sm text-text-secondary">Chọn vị trí trong danh sách (nhóm "Gợi ý" xếp ô phù hợp nhất lên đầu). Có thể cất một phần; phần chưa chọn vị trí sẽ chờ lần cất sau.</p>}
    {open && held.length > 0 && <Alert type="info" showIcon title={'Đang giữ chỗ — đến ' + new Date(Math.min(...held.map(row => new Date(row.expiresAt).getTime()))).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + '. Lệnh cất khác không dùng được phần chỗ này.'}
      description={<ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">{held.map(row => <li key={row.id} className="flex items-center gap-1">
        <span className="tabular-nums">{heldLabel(row)}</span>
        <Button htmlType="button" variant="link" size="sm" aria-label={`Bỏ giữ chỗ ${heldLabel(row)}`} disabled={locked} onClick={() => { setError(''); setReleaseFor(row); }}>Bỏ</Button>
      </li>)}</ul>}
      action={<Button htmlType="button" variant="outline" size="sm" disabled={locked} onClick={() => void hold(true)}>Bỏ tất cả</Button>} />}
    {options.isError && <Alert type="error" title="Không tải được vị trí cất." />}
    <Table<PutawayRow> rowKey="key" dataSource={tableRows} pagination={false} size="small" scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm', onCell: spanned, render: (_, { group }) => <div className="min-w-40">
        <div className="font-medium text-text-main">{group.productName}</div>
        <div className="text-sm text-text-secondary">Lô {group.lotLabel || '—'} · từ {group.fromLocationLabel || 'vị trí không còn trong danh mục'}</div>
        {workable && waiting(group) && placedText(group) && <div className="text-sm text-text-secondary">Đã cất: {placedText(group)}</div>}
      </div> },
      { title: 'Số lượng', align: 'right', onCell: spanned, render: (_, { group }) => {
        const done = (quantityUnits(group.confirmed) ?? 0n) > 0n;
        if (!waiting(group)) return <span className="whitespace-nowrap tabular-nums">{done ? 'Đã cất đủ' : '—'}</span>;
        const placed = placedNow(group), left = (quantityUnits(group.total) ?? 0n) - placed;
        return <div className="whitespace-nowrap tabular-nums" aria-live="polite">
          <div className="font-medium text-text-main">{cartons(group, group.total)}</div>
          {done && <div className="text-sm text-text-secondary">đã cất {cartons(group, group.confirmed)}/{cartons(group, group.requested)}</div>}
          {workable && (placed === 0n ? <div className="text-sm text-text-secondary">chưa chọn ô</div>
            : left < 0n ? <div className="text-sm text-text-danger">vượt lượng còn chờ cất</div>
            : left > 0n ? <div className="text-sm text-text-secondary">để lại {cartons(group, fromUnits(left))}</div> : null)}
        </div>;
      } },
      { title: 'Vị trí cất', render: (_, { group, row, index }) => !row ? <span className="text-sm">{placedText(group) || '—'}</span>
        : <PutawayLocationField label={`Vị trí cất ${group.productName} ${index + 1}`} warehouse={task.warehouseId} locations={slotsOf(group)}
          quantity={row.qtyBase} perCarton={group.piecesPerCarton} productDimensions={dimensionsOf(group)} measured={row.measuredLoad}
          mapOpen={mapFor === row.key} onMapOpenChange={open => setMapFor(open ? row.key : undefined)}
          disabled={locked || options.isFetching} value={row.locationId} reserved={allocations[group.key].filter(item => item !== row && item.locationId).map(item => item.locationId!)}
          advice={pickerAdvice(group, advice.currentData)}
          onChange={locationId => setRows(group, allocations[group.key].map(item => item.key === row.key ? { ...item, locationId, priorityCode: undefined } : item))} /> },
      // 10/12/2026: one unit column (cartons by default, or the base unit) and one quantity column in that unit.
      { title: 'Đơn vị tính', render: (_, { group, row, index }) => {
        if (!row) return null;
        const per = group.piecesPerCarton;
        return <Select aria-label={`Đơn vị tính ${group.productName} ${index + 1}`} className="w-24" size="small" disabled={locked || !per}
          value={rowUnit(row, per)} onChange={unit => updateRow(group, row, withUnit(row, unit as PutawayUnit, per))}
          options={[...(per ? [{ value: 'CARTON', label: packagingName }] : []), { value: 'BASE', label: group.baseUnit }]} />;
      } },
      { title: 'SL cất', align: 'right', render: (_, { group, row, index }) => {
        if (!row) return null;
        const text = rowQtyText(row, group.piecesPerCarton);
        return <Input aria-label={`SL cất ${group.productName} ${index + 1}`} className="w-24 text-right tabular-nums" size="small" inputMode="numeric"
          disabled={locked} value={text} status={text.trim() && !row.qtyBase ? 'error' : undefined}
          onChange={event => updateRow(group, row, withQtyText(row, event.target.value, group.piecesPerCarton))} />;
      } },
      { title: <span className="sr-only">Thao tác</span>, width: 64, render: (_, { group, row, index, last }) => {
        if (!row) return null;
        const rows = allocations[group.key];
        return <div className="flex items-center gap-1">
          {last && <Tooltip title="Chia thêm vị trí"><Button htmlType="button" variant="ghost" size="sm" aria-label={`Chia thêm vị trí cho ${group.productName}`}
            leftIcon={<PlusOutlined aria-hidden />} disabled={locked}
            onClick={() => setRows(group, [...rows.map((item, i) => (rows.length === 1 && i === 0 ? { ...item, qtyBase: '', qtyText: undefined } : item)), { key: crypto.randomUUID(), qtyBase: '' }])} /></Tooltip>}
          {rows.length > 1 && <Tooltip title="Bỏ vị trí này"><Button htmlType="button" variant="ghost" size="sm" aria-label={`Bỏ vị trí ${index + 1} của ${group.productName}`}
            leftIcon={<DeleteOutlined aria-hidden />} disabled={locked}
            onClick={() => { const next = rows.filter(item => item.key !== row.key); setRows(group, next.length === 1 ? [{ ...next[0], qtyBase: group.total }] : next); }} /></Tooltip>}
        </div>;
      } },
    ]} />
    {fitWarnings.map(row => <Alert key={row.locationId} type="error" title={row.text}
      action={<Button size="sm" variant="outline" disabled={locked} onClick={() => pickOther(row.locationId)}>Chọn ô khác</Button>} />)}
    {open && advice.isError && <Alert type="warning" title="Không tải được gợi ý vị trí cất." />}
    {retry.pendingKind === 'hold' && <Button variant="outline" loading={reserving.isLoading} onClick={() => void hold()}>Kiểm tra / thử giữ chỗ lại</Button>}
    {error && <Alert type="error" title={error} />}
    {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên vị trí và mã thao tác đã gửi." />}
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      {onClose && <Button htmlType="button" variant="outline" disabled={locked} onClick={onClose}>Đóng</Button>}
      {open && !retry.uncertain && <Button htmlType="button" variant="outline" loading={reserving.isLoading}
        disabled={locked || options.isFetching || !binsReady || 'error' in allocationCheck} onClick={() => void hold()}>Giữ chỗ vị trí đã chọn</Button>}
      {((open && !retry.uncertain) || retry.pendingKind === 'putaway') && <Button htmlType="button" variant="primary" leftIcon={<CheckOutlined aria-hidden />} loading={state.isLoading}
          disabled={state.isLoading || reserving.isLoading || releasing.isLoading || options.isFetching || !!options.isError || (!retry.uncertain && (!binsReady || fitWarnings.length > 0 || 'error' in allocationCheck))} onClick={() => setReview(true)}>
          {retry.uncertain ? 'Kiểm tra lại lần cất' : 'Kiểm tra vị trí và số lượng'}
        </Button>}
    </div>
    <Dialog open={!!releaseFor} onClose={() => { if (!releasing.isLoading && !retry.uncertain) setReleaseFor(undefined); }} title="Bỏ giữ chỗ">
      {releaseFor && <div className="space-y-4">
        <p className="m-0">Bỏ giữ chỗ <strong>{heldLabel(releaseFor)}</strong>. Hàng đã cất không thay đổi.</p>
        <label className="block space-y-2"><span className="block text-xs font-semibold text-text-main">Lý do</span>
          <Select aria-label="Lý do bỏ giữ chỗ" className="w-full" disabled={locked} value={releaseReason} onChange={value => setReleaseReason(value as ReservationReleaseReason)}
            options={Object.entries(RELEASE_REASONS).map(([value, label]) => ({ value, label }))} /></label>
        <label className="block space-y-2"><span className="block text-xs font-semibold text-text-main">Ghi chú{releaseReason === 'OTHER' ? ' (bắt buộc)' : ''}</span>
          <Input.TextArea aria-label="Ghi chú bỏ giữ chỗ" maxLength={500} rows={2} disabled={locked} value={releaseNote} onChange={event => setReleaseNote(event.target.value)} /></label>
        {error && <Alert type="error" title={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={releasing.isLoading || retry.uncertain} onClick={() => setReleaseFor(undefined)}>Quay lại</Button>
          <Button variant="primary" loading={releasing.isLoading} onClick={() => void releaseHeld()}>{retry.pendingKind === 'release' ? 'Kiểm tra / thử lại' : 'Bỏ giữ chỗ'}</Button>
        </div>
      </div>}
    </Dialog>
    <Dialog open={review} onClose={()=>{if (!locked) setReview(false);}} title="Xác nhận cất hàng">
      {groups.filter(group => chosen(group).length).map(group => {
        const now = chosen(group).reduce<bigint>((sum, row) => sum + (quantityUnits(row.qtyBase.trim()) ?? 0n), 0n);
        const after = (quantityUnits(group.total) ?? 0n) - now;
        return <div key={group.key} className="mb-2">
          <strong>{group.productName} · {group.lotLabel || 'Chưa có nhãn lô'}</strong>
          <ul>{chosen(group).map(row => <li key={row.key}>{locations.find(slot=>slot.id===row.locationId)?.code} · {cartons(group, row.qtyBase)}</li>)}</ul>
          {after > 0n && <p className="m-0 text-sm text-text-secondary">Sau lần này còn {cartons(group, fromUnits(after))} chờ cất.</p>}
        </div>;
      })}
      {error && <Alert type="error" title={error}/>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={locked} onClick={()=>setReview(false)}>Quay lại</Button>
        <Button variant="primary" loading={state.isLoading} disabled={!retry.uncertain && (!open || !binsReady || fitWarnings.length > 0 || 'error' in allocationCheck)}
          onClick={()=>void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận cất hàng'}</Button>
      </div>
    </Dialog>
  </div>;
  if (onClose) return content;
  return <PageContainer>
    <PageHeader title={`Cất hàng, ${task.documentNo}`} extra={<div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={locked} onClick={()=>navigate('/putaways')}>Yêu cầu cất hàng</Button>
      {receiptHref && <Button variant="outline" disabled={locked} to={receiptHref}>Về phiếu nhập</Button>}
      <Button variant="outline" disabled={locked} onClick={()=>void query.refetch()}>Tải lại</Button>
    </div>}/>
    {task.status === 'CONFIRMED' ? <Alert type="success" title="Đã cất hàng vào vị trí lưu trữ."/> :
      <p>{STATUS_TEXT[task.status] ?? task.status}</p>}
    <SectionCard title="Danh sách hàng cần cất">{content}</SectionCard>
    <SectionCard title="Lịch sử cất hàng">
      {activity.isError ? <Alert type="error" title="Không tải được lịch sử cất hàng." /> :
        <Table rowKey="id" loading={activity.isFetching} dataSource={activity.currentData?.events ?? []}
          scroll={{ x: 'max-content' }} columns={[
            { title: 'Thời điểm', render: (_, event) => formatDateTimeVi(event.at) },
            { title: 'Người thực hiện', render: (_, event) => event.actor?.name ?? 'Hệ thống' },
            { title: 'Thao tác', render: (_, event) => ({
              CREATED: 'Mở lệnh', CONFIRM_TRANSFER_TASK: 'Xác nhận cất hàng', RESERVE_PUTAWAY_DESTINATIONS: 'Giữ chỗ',
              RELEASE_PUTAWAY_RESERVATION: 'Bỏ giữ chỗ', RESERVATION_EXPIRED: 'Hết hạn giữ chỗ',
            }[event.action] ?? event.action) },
            { title: 'Diễn giải', render: (_, event) => event.reason ?? (event.result === 'SUCCESS' ? 'Thành công' : '—') },
            { title: 'Vị trí và lượng', render: (_, event) => event.lines.map(line => {
              const group = groups.find(item => item.lines.some(source => source.receiptLineId === line.receiptLineId));
              return `${line.locationCode ?? '—'} · ${group && line.qtyBase ? cartons(group, line.qtyBase) : line.qtyBase}`;
            }).join(', ') || '—' },
          ]} />}
    </SectionCard>
  </PageContainer>;
}
