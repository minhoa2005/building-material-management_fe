import { Alert, Input, Select, Table } from '@shared/ui';
import { addDecimal, compareDecimal, isNonNegativeDecimal, subDecimal } from '@shared/lib/decimal';
import { baseToUnitQty } from '@shared/lib/unitQuantity';
import type { PickPlanGroup, TransferDetail, TransferLine } from './api';
import { requestQuantityBase } from './sourceLocations';

export type PickForm = {
  recipientName?: string; vehiclePlate?: string; driverName?: string; driverPhone?: string; note?: string;
  picked?: Record<string, string>; shortReason?: string;
  /** Real quantity per bin in base units, keyed `${requestLineId}:${sourceBalanceId}`. */
  alloc?: Record<string, string>;
  /** What the storekeeper typed per bin, so partial input such as "2." is not rewritten while typing. */
  allocText?: Record<string, string>;
  /** Request line ids whose bins are entered in the base unit instead of the ordered unit. */
  baseEntry?: Record<string, boolean>;
};
type Task = TransferDetail['tasks'][number];

const binKey = (group: PickPlanGroup, balanceId: string) => `${group.requestLineId}:${balanceId}`;
const plannedAt = (group: PickPlanGroup, balanceId: string) => group.rows.find((row) => row.sourceBalanceId === balanceId)?.qtyBase ?? '0';
const allocOf = (group: PickPlanGroup, balanceId: string, form: PickForm) => form.alloc?.[binKey(group, balanceId)]?.trim() ?? plannedAt(group, balanceId);
const allocTotal = (group: PickPlanGroup, form: PickForm) => group.bins.reduce((sum, bin) => {
  const value = allocOf(group, bin.sourceBalanceId, form);
  return isNonNegativeDecimal(value) ? addDecimal(sum, value) : sum;
}, '0');
const maxAt = (group: PickPlanGroup, bin: PickPlanGroup['bins'][number]) => {
  const planned = plannedAt(group, bin.sourceBalanceId);
  return compareDecimal(bin.availableQtyBase, planned) >= 0 ? bin.availableQtyBase : planned;
};
const binLabel = (bin: PickPlanGroup['bins'][number]) => bin.locationCode || 'Ô đang lấy';
const groupsOf = (task: Task) => task.pickPlan ?? [];

const pickedOf = (line: TransferLine, form: PickForm) => form.picked?.[line.id]?.trim() || line.qtyBase;
const shortLines = (task: Task, form: PickForm) => (task.lines ?? []).filter((line) => compareDecimal(pickedOf(line, form), line.qtyBase) < 0);
const shortGroups = (task: Task, form: PickForm) => groupsOf(task).filter((group) => compareDecimal(allocTotal(group, form), group.plannedQtyBase) < 0);
const isShort = (task: Task, form: PickForm) => (groupsOf(task).length ? shortGroups(task, form).length > 0 : shortLines(task, form).length > 0);

/** Returns a message when the pick cannot be confirmed yet, otherwise ''. */
export function pickError(task: Task, form: PickForm) {
  if (!form.recipientName?.trim()) return 'Nhập tên người nhận bàn giao.';
  const groups = groupsOf(task);
  if (groups.length) {
    for (const group of groups) {
      for (const bin of group.bins) {
        const value = allocOf(group, bin.sourceBalanceId, form);
        if (!isNonNegativeDecimal(value)) return `Lượng lấy ở ô ${binLabel(bin)} của ${group.productName} không hợp lệ.`;
        if (compareDecimal(value, maxAt(group, bin)) > 0) return `Lượng lấy ở ô ${binLabel(bin)} vượt tồn khả dụng.`;
      }
      if (compareDecimal(allocTotal(group, form), group.plannedQtyBase) > 0) return `Tổng lượng lấy của ${group.productName} vượt lượng trong lệnh.`;
    }
    if (groups.every((group) => compareDecimal(allocTotal(group, form), '0') <= 0)) return 'Cần lấy ít nhất một dòng; nếu không hãy hủy phiếu xuất.';
    if (isShort(task, form) && !form.shortReason?.trim()) return 'Nhập lý do lấy thiếu.';
    return '';
  }
  for (const line of task.lines ?? []) {
    const value = pickedOf(line, form);
    if (!isNonNegativeDecimal(value)) return `Lượng lấy của ${line.productName} không hợp lệ.`;
    if (compareDecimal(value, line.qtyBase) > 0) return `Lượng lấy của ${line.productName} vượt lượng trong lệnh.`;
  }
  if ((task.lines ?? []).length && (task.lines ?? []).every((line) => compareDecimal(pickedOf(line, form), '0') <= 0)) return 'Cần lấy ít nhất một dòng; nếu không hãy hủy phiếu xuất.';
  if (shortLines(task, form).length && !form.shortReason?.trim()) return 'Nhập lý do lấy thiếu.';
  return '';
}

/** Request body fields for the confirm call. */
export function pickBody(task: Task, form: PickForm) {
  const trimmed = (value?: string) => value?.trim() || undefined;
  const base = {
    recipientName: form.recipientName!.trim(), vehiclePlate: trimmed(form.vehiclePlate), driverName: trimmed(form.driverName),
    driverPhone: trimmed(form.driverPhone), note: trimmed(form.note),
  };
  const groups = groupsOf(task);
  if (groups.length) {
    // Only request lines whose split or total changed are sent. Zero-quantity entries are kept so a bin can be emptied.
    const changed = groups.filter((group) => group.bins.some((bin) => allocOf(group, bin.sourceBalanceId, form) !== plannedAt(group, bin.sourceBalanceId)));
    const allocations = changed.flatMap((group) => group.bins
      .map((bin) => ({ requestLineId: group.requestLineId, sourceBalanceId: bin.sourceBalanceId, qtyBase: allocOf(group, bin.sourceBalanceId, form) }))
      .filter((row) => compareDecimal(row.qtyBase, '0') > 0 || plannedAt(group, row.sourceBalanceId) !== '0'));
    return { ...base, ...(allocations.length && { allocations }), ...(isShort(task, form) && { shortReason: form.shortReason!.trim() }) };
  }
  const short = shortLines(task, form);
  return {
    ...base,
    ...(short.length && { pickedLines: (task.lines ?? []).map((line) => ({ taskLineId: line.id, pickedQtyBase: pickedOf(line, form) })), shortReason: form.shortReason!.trim() }),
  };
}

function PickBins({ group, requestLine, form, set, disabled }: { group: PickPlanGroup; requestLine?: TransferLine; form: PickForm; set: (patch: PickForm) => void; disabled?: boolean }) {
  const factor = requestLine?.baseUnitsPerUnit;
  const orderedUnit = requestLine?.enteredUnit;
  const hasOrderedUnit = !!orderedUnit && !!factor && Number(factor) !== 1 && orderedUnit !== (requestLine?.baseUnit ?? group.baseUnit);
  const inBase = !hasOrderedUnit || !!form.baseEntry?.[group.requestLineId];
  const baseLabel = group.baseUnit ?? '';
  const unitLabel = inBase ? baseLabel : orderedUnit!;
  const toUnit = (value: string) => (inBase ? value : baseToUnitQty(value, { basePerUnit: factor }, false));
  const toBase = (text: string) => (inBase ? text.trim() : requestQuantityBase(text.trim(), factor!, baseLabel, orderedUnit!, null, false) ?? '');
  const total = allocTotal(group, form);
  const comparison = compareDecimal(total, group.plannedQtyBase);
  const unitOptions = hasOrderedUnit ? [{ value: 'ordered', label: orderedUnit! }, { value: 'base', label: baseLabel }] : [];
  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-text-main">{group.productName}{group.lotLabel && <span className="font-normal text-text-muted"> · Lô {group.lotLabel}</span>}</div>
        {unitOptions.length > 0 && (
          <Select aria-label={`Đơn vị nhập ${group.productName}`} className="w-28" disabled={disabled} value={inBase ? 'base' : 'ordered'} options={unitOptions}
            onChange={(value: string) => set({ baseEntry: { ...form.baseEntry, [group.requestLineId]: value === 'base' } })} />
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {group.bins.map((bin) => {
          const key = binKey(group, bin.sourceBalanceId), value = allocOf(group, bin.sourceBalanceId, form);
          const label = `Lấy ở ô ${binLabel(bin)} (${unitLabel})`;
          const error = !isNonNegativeDecimal(value) ? 'Nhập số lượng hợp lệ.' : compareDecimal(value, maxAt(group, bin)) > 0 ? 'Vượt tồn khả dụng tại ô này.' : '';
          const text = form.allocText?.[key];
          return (
            <label key={key} className="block min-w-0 space-y-1">
              <span className="text-sm font-medium text-text-main">{label}</span>
              <Input aria-label={label} className="tabular-nums" inputMode="decimal" disabled={disabled} status={error ? 'error' : undefined}
                value={text !== undefined && toBase(text) === value ? text : toUnit(value)}
                onChange={(event) => set({ allocText: { ...form.allocText, [key]: event.target.value }, alloc: { ...form.alloc, [key]: toBase(event.target.value) } })} />
              <span className="block text-sm tabular-nums text-text-secondary">Khả dụng {toUnit(maxAt(group, bin))} {unitLabel}{bin.lockedByStocktake && ' · đang khóa kiểm kê'}</span>
              {error && <span className="block text-sm text-text-danger" aria-live="polite">{error}</span>}
            </label>
          );
        })}
      </div>
      <p aria-live="polite" className={`m-0 text-sm tabular-nums ${comparison > 0 ? 'text-text-danger' : 'text-text-main'}`}>
        Tổng lấy {toUnit(total)} / {toUnit(group.plannedQtyBase)} {unitLabel}
        {comparison < 0 && `, thiếu ${toUnit(subDecimal(group.plannedQtyBase, total))} ${unitLabel}.`}
        {comparison > 0 && ', vượt lượng trong lệnh.'}
      </p>
    </div>
  );
}

export function TransferPickConfirm({ task, requestLines, form, onChange, disabled }: { task: Task; requestLines?: TransferLine[]; form: PickForm; onChange: (next: PickForm) => void; disabled?: boolean }) {
  const set = (patch: PickForm) => onChange({ ...form, ...patch });
  const groups = groupsOf(task);
  const short = isShort(task, form);
  const field = (label: string, key: keyof PickForm, required = false, max = 160) => (
    <label className="block space-y-1"><span className="text-xs font-semibold text-text-main">{label}{required && <span className="text-text-danger"> *</span>}</span>
      <Input aria-label={label} maxLength={max} disabled={disabled} value={(form[key] as string | undefined) ?? ''} onChange={(event) => set({ [key]: event.target.value })} /></label>
  );
  return (
    <div className="space-y-3">
      {groups.length > 0 && groups.map((group) => (
        <PickBins key={group.requestLineId} group={group} requestLine={requestLines?.find((line) => line.id === group.requestLineId)} form={form} set={set} disabled={disabled} />
      ))}
      {!groups.length && !!task.lines?.length && (
        <Table<TransferLine> size="small" rowKey="id" dataSource={task.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
          { title: 'Sản phẩm', render: (_, row) => <div>{row.productName}{row.lotLabel && <div className="text-xs text-text-muted">Lô {row.lotLabel}</div>}</div> },
          { title: 'Theo lệnh', align: 'right', render: (_, row) => `${row.qtyBase} ${row.baseUnit ?? ''}` },
          { title: 'Lấy thực tế', render: (_, row) => <Input aria-label={`Lấy thực tế ${row.productName}`} inputMode="decimal" className="w-28" disabled={disabled}
            value={form.picked?.[row.id] ?? row.qtyBase} onChange={(event) => set({ picked: { ...form.picked, [row.id]: event.target.value } })} /> },
        ]} />
      )}
      {short && <Alert type="warning" title="Lấy thiếu so với lệnh" description={<div className="space-y-2"><p className="m-0">Phần thiếu được nhả giữ chỗ và phiếu xuất chỉ ghi số đã lấy; yêu cầu vẫn mở để xuất bù hoặc đóng một phần.</p>{field('Lý do lấy thiếu', 'shortReason', true, 500)}</div>} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {field('Tên người nhận bàn giao', 'recipientName', true)}
        {field('Biển số xe', 'vehiclePlate', false, 20)}
        {field('Tên tài xế', 'driverName')}
        {field('Số điện thoại tài xế', 'driverPhone', false, 30)}
      </div>
      {field('Ghi chú bàn giao', 'note', false, 500)}
    </div>
  );
}
