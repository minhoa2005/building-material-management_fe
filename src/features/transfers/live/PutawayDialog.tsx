import { PutawayLocationField } from './PutawayLocationField';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { fitsSlot, putawayFit } from '@shared/lib/rackFit';
import { PutawayFitAlerts, usePutawayFit } from './PutawayFit';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BulbOutlined, CheckOutlined, DeleteOutlined, InboxOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Select, Table, TableSkeleton, Tag } from '@shared/ui';
import { useUomCatalog } from '@shared/lib/useUnitName';
import { CartonQtyInput, formatCartons, PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { quantityUnits } from '@features/return-workflows/quantity';
import { useConfirmTransferTaskMutation, useLazyPutawaySuggestionsQuery, useTransferOptionsQuery, useTransferPutawayTaskQuery } from './api';
import { fromUnits, PRIORITY_LABELS, putawayDestinations, putawayGroups, suggestedAllocations, type Allocation, type PutawayGroup } from './putawayAllocation';

export { putawayDestinations, putawayGroups, type Allocation, type PutawayGroup } from './putawayAllocation';

type PutawayTaskRef = { id: string; documentNo: string };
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
  const [review, setReview] = useState(false);
  const {name: packagingName} = usePackagingUnit();
  const { unitName } = useUomCatalog();

  const query = useTransferPutawayTaskQuery(id);
  const task = query.currentData;
  const workable = putawayOpenStatus(task?.status);
  const options = useTransferOptionsQuery({ warehouseId: task?.warehouseId || '', mode: 'locations' }, { skip: !task || !workable });
  const [confirm, state] = useConfirmTransferTaskMutation();
  const [suggest, suggestion] = useLazyPutawaySuggestionsQuery();
  const retry = useRetryableCommand();
  const [edited, setEdited] = useState<Record<string, Allocation[]>>({});
  const [error, setError] = useState('');
  const [suggestNote, setSuggestNote] = useState<{ type: 'info' | 'warning'; text: string }>();
  /** Allocation row whose 3D map is open, e.g. after "Chọn ô khác" on a warning. */
  const [mapFor, setMapFor] = useState<string>();
  const locked = state.isLoading || retry.uncertain;
  const locations = (options.currentData?.locations || []).filter(row => row.locationType === 'STORAGE' && row.isActive);
  // The group's base unit is only displayed (labels, messages), so it carries the catalogue name instead of the code.
  const groups = task ? putawayGroups(task.lines).map(group => ({ ...group, baseUnit: unitName(group.baseUnit) })) : [];
  /** Product size of a group; its base unit is the catalogue name, used only in capacity messages. */
  const dimensionsOf = (group: PutawayGroup) => group.lines[0]?.productDimensions && { ...group.lines[0].productDimensions, baseUnit: group.baseUnit };
  const waiting = (group: PutawayGroup) => (quantityUnits(group.total) ?? 0n) > 0n;
  // 09/12/2026: every active storage location is offered; stock already there (any product or lot) only uses volume.
  const slotsOf=(_group:PutawayGroup)=>locations;
  const allocationsOf = (group: PutawayGroup): Allocation[] => edited[group.key]
    ?? [{ key: group.key, locationId: group.lines.find(line => line.toLocationId)?.toLocationId ?? undefined, qtyBase: group.total }];
  const allocations = Object.fromEntries(groups.map(group => [group.key, allocationsOf(group)]));
  const chosen = (group: PutawayGroup) => waiting(group) ? allocations[group.key].filter(row => row.locationId) : [];
  const fit = usePutawayFit(workable ? groups.flatMap(group => chosen(group).flatMap(row => {
    const found = putawayFit(slotsOf(group).find(slot => slot.id === row.locationId), Number(row.qtyBase), Number(group.piecesPerCarton), dimensionsOf(group), row.measuredLoad);
    return found ? [found] : [];
  })) : []);
  if (query.isError) return <Alert type="error" title="Không tải được lệnh cất hàng." />;
  if (!task) return <TableSkeleton rows={2} columns={5} ariaLabel="Đang tải lệnh cất hàng" />;
  const setRows = (group: PutawayGroup, rows: Allocation[]) => { fit.reset(); setEdited(current => ({ ...current, [group.key]: rows })); };
  const submit = async (override = false) => {
    const result = retry.uncertain ? undefined : putawayDestinations(groups, allocations, packagingName);
    if (result && 'error' in result) { setError(result.error); return; }
    setError('');
    try {
      const done = await fit.confirm(acceptedRackFit => retry.run('putaway', { id: task.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
        destinations: result?.destinations ?? [], ...(acceptedRackFit && { acceptedRackFit }) } }, payload => confirm(payload).unwrap()), override);
      if (done) { setReview(false); setEdited({}); setSuggestNote(undefined); if (onDone) onDone(); else await query.refetch(); }
      else setReview(false);
    } catch (cause) { setError(errorText(cause)); }
  };
  /** 09/12/2026: fills the rows from the server recommendation; the confirmation still rechecks every bin. */
  const applySuggestion = async () => {
    try {
      const data = await suggest(task.id).unwrap();
      fit.reset(); setEdited(suggestedAllocations(groups, data));
      const unplaced = data.lines.filter(line => (quantityUnits(line.unplacedQtyBase) ?? 0n) > 0n);
      setSuggestNote(unplaced.length
        ? { type: 'warning', text: 'Chưa đủ chỗ phù hợp cho: ' + unplaced.map(line => `${line.productName} (${formatCartons(line.unplacedQtyBase, task.lines.find(row => row.receiptLineId === line.receiptLineId)?.piecesPerCarton ?? undefined, unitName(line.baseUnit), packagingName)})`).join(', ') + '. Có thể cất phần đã gợi ý trước, phần còn lại cất sau.' }
        : { type: 'info', text: 'Đã điền vị trí gợi ý: ưu tiên ô có cùng mã hàng, rồi ô vừa đủ chỗ nhất. Kiểm tra trước khi cất; hệ thống kiểm tra lại sức chứa khi xác nhận.' });
    } catch (cause) { setSuggestNote({ type: 'warning', text: errorText(cause) }); }
  };
  const pickOther = (locationId: string) => setMapFor(Object.values(allocations).flat().find(row => row.locationId === locationId)?.key);
  const open = workable && (task.sourceKind === 'PURCHASE' ? task.requestStatus === 'POSTED' : task.requestStatus === 'APPROVED');
  const allocationCheck = putawayDestinations(groups, allocations, packagingName);
  const binsReady = groups.every(group => chosen(group).every(row => {
    const slot = slotsOf(group).find(location => location.id === row.locationId);
    return slot && !slot.lockedByStocktake && fitsSlot(slot, Number(row.qtyBase), Number(group.piecesPerCarton), dimensionsOf(group), row.measuredLoad, true);
  }));
  const cartons = (group: PutawayGroup, qty: string) => formatCartons(qty, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName);
  const placedList = (group: PutawayGroup) => {
    const byBin = new Map<string, { label: string; units: bigint }>();
    for (const row of group.lines.flatMap(line => line.placements ?? [])) {
      const units = (byBin.get(row.locationId)?.units ?? 0n) + (quantityUnits(row.qtyBase) ?? 0n);
      byBin.set(row.locationId, { label: row.locationLabel ?? row.locationId, units });
    }
    if (!byBin.size) return null;
    return <ul className="m-0 list-none space-y-1 p-0">{[...byBin].map(([binId, { label, units }]) =>
      <li key={binId}>{label}: <span className="tabular-nums">{cartons(group, fromUnits(units))}</span></li>)}</ul>;
  };
  const content = <div className="space-y-4">
    <dl className="m-0 grid gap-4 sm:grid-cols-3">
      <div><dt className="text-text-secondary">Lệnh cất hàng</dt><dd className="m-0">{task.documentNo}</dd></div>
      <div><dt className="text-text-secondary">Phiếu nhận</dt><dd className="m-0">{task.receiptNo}</dd></div>
      <div><dt className="text-text-secondary">Kho đích</dt><dd className="m-0">{task.warehouseLabel || 'Không còn trong danh mục'}</dd></div>
    </dl>
    {open && <div className="flex flex-wrap items-center gap-2">
      <Button htmlType="button" variant="outline" leftIcon={<BulbOutlined aria-hidden />} loading={suggestion.isFetching}
        disabled={locked || suggestion.isFetching || options.isFetching} onClick={() => void applySuggestion()}>Gợi ý vị trí</Button>
      <span className="text-sm text-text-secondary">Có thể cất một phần; phần chưa chọn vị trí sẽ chờ lần cất sau.</span>
    </div>}
    {suggestNote && <Alert type={suggestNote.type} showIcon title={suggestNote.text} />}
    {options.isError && <Alert type="error" title="Không tải được vị trí cất." />}
    <Table<PutawayGroup> rowKey="key" dataSource={groups} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'STT', width: 56, render: (_, __, index) => index + 1 },
      { title: 'Sản phẩm', dataIndex: 'productName' },
      { title: 'Lô', render: (_, group) => group.lotLabel || '—' },
      { title: 'Vị trí nhận', render: (_, group) => group.fromLocationLabel || 'Không còn trong danh mục' },
      { title: 'Số lượng', align: 'right', render: (_, group) => !waiting(group) && (quantityUnits(group.confirmed) ?? 0n) > 0n
        ? <span className="tabular-nums">Đã cất đủ {cartons(group, group.requested)}</span>
        : (quantityUnits(group.confirmed) ?? 0n) > 0n
        ? <span className="tabular-nums">Còn {cartons(group, group.total)}<span className="block text-sm text-text-secondary">Đã cất {cartons(group, group.confirmed)} / {cartons(group, group.requested)}</span></span>
        : <span className="tabular-nums">{cartons(group, group.total)}</span> },
      { title: 'Vị trí cất', render: (_, group) => {
        if (!workable || !waiting(group)) return placedList(group) ?? '—';
        const rows = allocations[group.key];
        const placed = rows.filter(row => row.locationId).reduce<bigint>((sum, row) => sum + (quantityUnits(row.qtyBase.trim()) ?? 0n), 0n);
        const left = (quantityUnits(group.total) ?? 0n) - placed;
        return <div className="space-y-2">
          {placedList(group) && <div className="text-sm text-text-secondary">Đã cất: {placedList(group)}</div>}
          {rows.map((row, index) => <div key={row.key} className="flex flex-wrap items-center gap-2">
            <PutawayLocationField label={`Vị trí cất ${group.productName} ${index + 1}`} warehouse={task.warehouseId} locations={slotsOf(group)}
              quantity={row.qtyBase} perCarton={group.piecesPerCarton} productDimensions={dimensionsOf(group)} measured={row.measuredLoad}
              mapOpen={mapFor === row.key} onMapOpenChange={open => setMapFor(open ? row.key : undefined)}
              disabled={locked || options.isFetching} value={row.locationId} reserved={rows.filter(item => item !== row && item.locationId).map(item => item.locationId!)}
              onChange={locationId=>setRows(group, rows.map(item=>item.key===row.key ? {...item,locationId,priorityCode:undefined} : item))}/>
            {row.priorityCode && row.locationId && <Tag color="blue">{PRIORITY_LABELS[row.priorityCode]}</Tag>}
            <CartonQtyInput label={`SL cất ${group.productName} ${index + 1}`} perCarton={group.piecesPerCarton ?? undefined} baseUnit={group.baseUnit}
              disabled={locked} value={row.qtyBase}
              onChange={qtyBase => setRows(group, rows.map(item => (item.key === row.key ? { ...item, qtyBase } : item)))} />
            {rows.length > 1 && <Button htmlType="button" variant="ghost" size="sm" aria-label={`Bỏ vị trí ${index + 1}`} disabled={locked} leftIcon={<DeleteOutlined />}
              onClick={() => {
                const next = rows.filter(item => item.key !== row.key);
                setRows(group, next.length === 1 ? [{ ...next[0], qtyBase: group.total }] : next);
              }} />}
          </div>)}
          <div className="flex flex-wrap items-center gap-3">
            <Button htmlType="button" variant="link" size="sm" leftIcon={<PlusOutlined />} disabled={locked}
              onClick={() => setRows(group, [...rows.map((item, index) => (rows.length === 1 && index === 0 ? { ...item, qtyBase: '' } : item)),
                { key: crypto.randomUUID(), qtyBase: '' }])}>Chia thêm vị trí</Button>
            <span className="text-sm text-text-main" aria-live="polite">{placed > 0n
              ? <>Lần này cất {cartons(group, fromUnits(placed))} / còn {cartons(group, group.total)}</>
              : <>Chưa chọn vị trí cất · còn {cartons(group, group.total)}</>}</span>
            {left !== 0n && placed > 0n && <span className={left > 0n ? 'text-sm text-text-secondary' : 'text-sm text-text-danger'}>
              {left > 0n ? `Còn ${cartons(group, fromUnits(left))} chờ lần cất sau` : 'Vượt lượng còn chờ cất'}
            </span>}
          </div>
        </div>;
      } },
    ]} />
    {workable && <PutawayFitAlerts fit={fit} onPickOther={pickOther} />}
    {error && <Alert type="error" title={error} />}
    {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại giữ nguyên vị trí và mã thao tác đã gửi." />}
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      {onClose && <Button htmlType="button" variant="outline" disabled={locked} onClick={onClose}>Đóng</Button>}
      {open && (() => {
        const override = !retry.uncertain && fit.lift.length > 0 && !fit.base.length;
        return <Button htmlType="button" variant="primary" leftIcon={<CheckOutlined aria-hidden />} loading={state.isLoading}
          disabled={state.isLoading || options.isFetching || !!options.isError || (!retry.uncertain && (!binsReady || fit.base.length > 0 || 'error' in allocationCheck))} onClick={() => onClose || override || retry.uncertain ? void submit(override) : setReview(true)}>
          {retry.uncertain ? 'Kiểm tra / thử lại' : override ? 'Bỏ qua cảnh báo và cất hàng' : onClose ? 'Xác nhận cất hàng' : 'Cất hàng'}
        </Button>;
      })()}
    </div>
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
        <Button variant="primary" loading={state.isLoading} onClick={()=>void submit()}>{retry.uncertain?'Kiểm tra / thử lại':'Xác nhận cất hàng'}</Button>
      </div>
    </Dialog>
  </div>;
  if (onClose) return content;
  return <PageContainer>
    <PageHeader title={`Cất hàng, ${task.documentNo}`} extra={<div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={locked} onClick={()=>navigate('/putaways')}>Yêu cầu cất hàng</Button>
      {task.requestId && <Button variant="outline" disabled={locked} to={'/transfers/'+encodeURIComponent(task.requestId)}>Về đơn chuyển kho</Button>}
      <Button variant="outline" disabled={locked} onClick={()=>void query.refetch()}>Tải lại</Button>
    </div>}/>
    {task.status === 'CONFIRMED' ? <Alert type="success" title={task.sourceKind === 'PURCHASE' ? 'Đã cất hàng nhập mua vào vị trí lưu trữ.' : task.requestStatus === 'COMPLETED' ? 'Đã cất hàng. Đơn chuyển kho tự động hoàn thành.' : 'Đã cất hàng.'}/> :
      <p>{STATUS_TEXT[task.status] ?? task.status}</p>}
    <SectionCard title="Danh sách hàng cần cất">{content}</SectionCard>
  </PageContainer>;
}
