import { Alert, Input, Table } from '@shared/ui';
import { compareDecimal, isNonNegativeDecimal } from '@shared/lib/decimal';
import type { TransferDetail, TransferLine } from './api';

export type PickForm = {
  recipientName?: string; vehiclePlate?: string; driverName?: string; driverPhone?: string; note?: string;
  picked?: Record<string, string>; shortReason?: string;
};
type Task = TransferDetail['tasks'][number];

const pickedOf = (line: TransferLine, form: PickForm) => form.picked?.[line.id]?.trim() || line.qtyBase;
const shortLines = (task: Task, form: PickForm) => (task.lines ?? []).filter((line) => compareDecimal(pickedOf(line, form), line.qtyBase) < 0);

/** Returns a message when the pick cannot be confirmed yet, otherwise ''. */
export function pickError(task: Task, form: PickForm) {
  if (!form.recipientName?.trim()) return 'Nhập tên người nhận bàn giao.';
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
  const short = shortLines(task, form);
  return {
    recipientName: form.recipientName!.trim(), vehiclePlate: trimmed(form.vehiclePlate), driverName: trimmed(form.driverName),
    driverPhone: trimmed(form.driverPhone), note: trimmed(form.note),
    ...(short.length && { pickedLines: (task.lines ?? []).map((line) => ({ taskLineId: line.id, pickedQtyBase: pickedOf(line, form) })), shortReason: form.shortReason!.trim() }),
  };
}

export function TransferPickConfirm({ task, form, onChange, disabled }: { task: Task; form: PickForm; onChange: (next: PickForm) => void; disabled?: boolean }) {
  const set = (patch: PickForm) => onChange({ ...form, ...patch });
  const short = shortLines(task, form);
  const field = (label: string, key: keyof PickForm, required = false, max = 160) => (
    <label className="block space-y-1"><span className="text-xs font-semibold text-text-main">{label}{required && <span className="text-text-danger"> *</span>}</span>
      <Input aria-label={label} maxLength={max} disabled={disabled} value={(form[key] as string | undefined) ?? ''} onChange={(event) => set({ [key]: event.target.value })} /></label>
  );
  return (
    <div className="space-y-3">
      {!!task.lines?.length && (
        <Table<TransferLine> size="small" rowKey="id" dataSource={task.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
          { title: 'Sản phẩm', render: (_, row) => <div>{row.productName}{row.lotLabel && <div className="text-xs text-text-muted">Lô {row.lotLabel}</div>}</div> },
          { title: 'Theo lệnh', align: 'right', render: (_, row) => `${row.qtyBase} ${row.baseUnit ?? ''}` },
          { title: 'Lấy thực tế', render: (_, row) => <Input aria-label={`Lấy thực tế ${row.productName}`} inputMode="decimal" className="w-28" disabled={disabled}
            value={form.picked?.[row.id] ?? row.qtyBase} onChange={(event) => set({ picked: { ...form.picked, [row.id]: event.target.value } })} /> },
        ]} />
      )}
      {short.length > 0 && <Alert type="warning" title="Lấy thiếu so với lệnh" description={<div className="space-y-2"><p className="m-0">Phần thiếu được nhả giữ chỗ và phiếu xuất chỉ ghi số đã lấy; yêu cầu vẫn mở để xuất bù hoặc đóng một phần.</p>{field('Lý do lấy thiếu', 'shortReason', true, 500)}</div>} />}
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
