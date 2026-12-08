import { PutawayLocationField } from './PutawayLocationField';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { fitsSlot, putawayFit } from '@shared/lib/rackFit';
import { PutawayFitAlerts, usePutawayFit } from './PutawayFit';
import { MeasuredLoadFields, type MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckOutlined, DeleteOutlined, InboxOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Select, Table, TableSkeleton } from '@shared/ui';
import { CartonQtyInput, formatCartons, PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { quantityUnits } from '@features/return-workflows/quantity';
import { useConfirmTransferTaskMutation, useTransferOptionsQuery, useTransferPutawayTaskQuery, type TransferPutawayTask } from './api';

type PutawayTaskRef = { id: string; documentNo: string };
type TaskLine = TransferPutawayTask['lines'][number];
/** 30/11/2026: receipt lines of the same product, lot and receiving bin are put away as one row. */
export type PutawayGroup = { key: string; productName: string; lotLabel: string | null; fromLocationLabel: string | null; baseUnit: string;
  piecesPerCarton?: string | null; lines: TaskLine[]; total: string };
export type Allocation = { measuredLoad?:MeasuredLoad; key: string; locationId?: string; qtyBase: string };
type Destination = { measuredLoad?:MeasuredLoad; receiptLineId: string; locationId: string; qtyBase: string };

const SCALE = 1_000_000n;
const fromUnits = (units: bigint) => {
  const fraction = (units % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
  return `${units / SCALE}${fraction ? `.${fraction}` : ''}`;
};
const errorText = (cause: unknown) => (cause as { data?: { message?: string } })?.data?.message || 'Không cất được hàng. Kiểm tra và thử lại.';

export function putawayGroups(lines: TaskLine[]): PutawayGroup[] {
  const groups = new Map<string, PutawayGroup>();
  for (const line of lines) {
    const key = line.productId ? `${line.productId}:${line.lotId ?? ''}:${line.receivingLocationId ?? ''}` : line.receiptLineId;
    const group = groups.get(key) ?? { key, productName: line.productName, lotLabel: line.lotLabel, fromLocationLabel: line.fromLocationLabel,
      baseUnit: line.baseUnit, piecesPerCarton: line.piecesPerCarton, lines: [], total: '0' };
    group.lines.push(line);
    group.total = fromUnits((quantityUnits(group.total) ?? 0n) + (quantityUnits(line.qtyBase) ?? 0n));
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Checks each row's bins and splits them over the receipt lines in order, so the server gets per-line destinations. */
export function putawayDestinations(groups: PutawayGroup[], allocations: Record<string, Allocation[]>, packagingName='Hộp'): { destinations: Destination[] } | { error: string } {
  const destinations: Destination[] = [];
  for (const group of groups) {
    const rows = allocations[group.key] ?? [];
    if (!rows.length || rows.some(row => !row.locationId)) return { error: `Chọn vị trí cất cho ${group.productName}.` };
    if (new Set(rows.map(row => row.locationId)).size !== rows.length) return { error: `${group.productName}, Mỗi vị trí chỉ chọn một lần.` };
    const units = rows.map(row => quantityUnits(row.qtyBase.trim()));
    if (units.some(value => !value)) return { error: `${group.productName}, Nhập số lượng cho từng vị trí.` };
    const total = units.reduce<bigint>((sum, value) => sum + value!, 0n);
    if (total !== quantityUnits(group.total)) return { error: `${group.productName}, Tổng số lượng cất phải bằng ${formatCartons(group.total, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)}.` };
    const left = [...units] as bigint[];
    for (const line of group.lines) {
      let need = quantityUnits(line.qtyBase) ?? 0n;
      rows.forEach((row, index) => {
        const part = need < left[index] ? need : left[index];
        if (part <= 0n) return;
        left[index] -= part; need -= part;
        destinations.push({ receiptLineId: line.receiptLineId, locationId: row.locationId!, qtyBase: fromUnits(part), ...(row.measuredLoad && {measuredLoad:row.measuredLoad}) });
      });
    }
  }
  return { destinations };
}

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

  const query = useTransferPutawayTaskQuery(id);
  const task = query.currentData;
  const options = useTransferOptionsQuery({ warehouseId: task?.warehouseId || '', mode: 'locations' }, { skip: !task || task.status !== 'OPEN' });
  const [confirm, state] = useConfirmTransferTaskMutation();
  const retry = useRetryableCommand();
  const [edited, setEdited] = useState<Record<string, Allocation[]>>({});
  const [error, setError] = useState('');
  /** Allocation row whose 3D map is open, e.g. after "Chọn ô khác" on a warning. */
  const [mapFor, setMapFor] = useState<string>();
  const locked = state.isLoading || retry.uncertain;
  const locations = (options.currentData?.locations || []).filter(row => row.locationType === 'STORAGE' && row.isActive && !row.rackOccupied);
  const groups = task ? putawayGroups(task.lines) : [];
  const allocationsOf = (group: PutawayGroup): Allocation[] => edited[group.key]
    ?? [{ key: group.key, locationId: group.lines[0].toLocationId ?? undefined, qtyBase: group.total }];
  const allocations = Object.fromEntries(groups.map(group => [group.key, allocationsOf(group)]));
  const fit = usePutawayFit(task?.status === 'OPEN' ? groups.flatMap(group => allocations[group.key].flatMap(row => {
    const found = putawayFit(locations.find(slot => slot.id === row.locationId), Number(row.qtyBase), Number(group.piecesPerCarton), group.lines[0]?.stacking, row.measuredLoad);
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
      if (done) { setReview(false); if (onDone) onDone(); else await query.refetch(); }
      else setReview(false);
    } catch (cause) { setError(errorText(cause)); }
  };
  const pickOther = (locationId: string) => setMapFor(Object.values(allocations).flat().find(row => row.locationId === locationId)?.key);
  const open = task.status === 'OPEN' && (task.sourceKind === 'PURCHASE' ? task.requestStatus === 'POSTED' : task.requestStatus === 'APPROVED');
  const allocationCheck = putawayDestinations(groups, allocations, packagingName);
  const binsReady = groups.every(group => allocations[group.key].every(row => {
    const slot = locations.find(location => location.id === row.locationId);
    return slot && !slot.lockedByStocktake && fitsSlot(slot, Number(row.qtyBase), Number(group.piecesPerCarton), group.lines[0]?.stacking, row.measuredLoad, true);
  }));
  const content = <div className="space-y-4">
    <dl className="m-0 grid gap-4 sm:grid-cols-3">
      <div><dt className="text-text-secondary">Lệnh cất hàng</dt><dd className="m-0">{task.documentNo}</dd></div>
      <div><dt className="text-text-secondary">Phiếu nhận</dt><dd className="m-0">{task.receiptNo}</dd></div>
      <div><dt className="text-text-secondary">Kho đích</dt><dd className="m-0">{task.warehouseLabel || 'Không còn trong danh mục'}</dd></div>
    </dl>
    {options.isError && <Alert type="error" title="Không tải được vị trí cất." />}
    <Table<PutawayGroup> rowKey="key" dataSource={groups} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'STT', width: 56, render: (_, __, index) => index + 1 },
      { title: 'Sản phẩm', dataIndex: 'productName' },
      { title: 'Lô', render: (_, group) => group.lotLabel || '—' },
      { title: 'Vị trí nhận', render: (_, group) => group.fromLocationLabel || 'Không còn trong danh mục' },
      { title: 'Số lượng', align: 'right', render: (_, group) =>
        <span className="tabular-nums">{formatCartons(group.total, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)}</span> },
      { title: 'Vị trí cất', render: (_, group) => {
        if (task.status !== 'OPEN') {
          const placed = group.lines.flatMap(line => line.placements ?? []);
          const byBin = new Map<string, { label: string; units: bigint }>();
          for (const row of placed) {
            const units = (byBin.get(row.locationId)?.units ?? 0n) + (quantityUnits(row.qtyBase) ?? 0n);
            byBin.set(row.locationId, { label: row.locationLabel ?? row.locationId, units });
          }
          if (!placed.length) return '—';
          return <ul className="m-0 list-none space-y-1 p-0">{[...byBin].map(([id, { label, units }]) =>
            <li key={id}>{label}: <span className="tabular-nums">{formatCartons(fromUnits(units), group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)}</span></li>)}</ul>;
        }
        const rows = allocations[group.key];
        const placed = rows.reduce<bigint>((sum, row) => sum + (quantityUnits(row.qtyBase.trim()) ?? 0n), 0n);
        const left = (quantityUnits(group.total) ?? 0n) - placed;
        return <div className="space-y-2">
          {rows.map((row, index) => <div key={row.key} className="flex flex-wrap items-center gap-2">
            <PutawayLocationField label={`Vị trí cất ${group.productName} ${index + 1}`} warehouse={task.warehouseId} locations={locations}
              quantity={row.qtyBase} perCarton={group.piecesPerCarton} stacking={group.lines[0]?.stacking} measured={row.measuredLoad}
              mapOpen={mapFor === row.key} onMapOpenChange={open => setMapFor(open ? row.key : undefined)}
              disabled={locked || options.isFetching} value={row.locationId} reserved={Object.values(allocations).flat().filter(item => item !== row && item.locationId).map(item => item.locationId!)}
              onChange={locationId=>setRows(group, rows.map(item=>item.key===row.key ? {...item,locationId} : item))}/>
            <MeasuredLoadFields disabled={locked} value={row.measuredLoad} onChange={v=>setRows(group,rows.map(item=>item.key===row.key?{...item,measuredLoad:v}:item))}/>
            {rows.length > 1 && <CartonQtyInput label={`SL cất ${group.productName} ${index + 1}`} perCarton={group.piecesPerCarton ?? undefined} baseUnit={group.baseUnit}
              disabled={locked} value={row.qtyBase}
              onChange={qtyBase => setRows(group, rows.map(item => (item.key === row.key ? { ...item, qtyBase } : item)))} />}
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
            {rows.length > 1 && <span className="text-sm text-text-main" aria-live="polite">Tổng phân bổ {formatCartons(fromUnits(placed), group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)} / {formatCartons(group.total, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)}</span>}
            {rows.length > 1 && left !== 0n && <span className={left > 0n ? 'text-sm text-text-secondary' : 'text-sm text-text-danger'}>
              {left > 0n ? `Còn ${formatCartons(fromUnits(left), group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)} chưa chia` : 'Vượt số lượng nhận'}
            </span>}
          </div>
        </div>;
      } },
    ]} />
    {task.status === 'OPEN' && <PutawayFitAlerts fit={fit} onPickOther={pickOther} />}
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
      {groups.map(group => <div key={group.key} className="mb-2">
        <strong>{group.productName} · {group.lotLabel || 'Chưa có nhãn lô'}</strong>
        <ul>{allocations[group.key].map(row => <li key={row.key}>{locations.find(slot=>slot.id===row.locationId)?.code} · {formatCartons(row.qtyBase,group.piecesPerCarton ?? undefined,group.baseUnit,packagingName)}</li>)}</ul>
      </div>)}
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
      <p>{task.status === 'CANCELLED' ? 'Đã hủy' : 'Chờ cất'}</p>}
    <SectionCard title="Danh sách hàng cần cất">{content}</SectionCard>
  </PageContainer>;
}
