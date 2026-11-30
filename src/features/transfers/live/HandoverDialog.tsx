import { useState } from 'react';
import { CarOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Select } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useConfirmTransferTaskMutation, type TransferDetail } from './api';

type Task = TransferDetail['tasks'][number];
export type HandoverFields = { recipientName: string; vehiclePlate: string; phone: string };
type Errors = Partial<Record<keyof HandoverFields, string>>;

const empty: HandoverFields = { recipientName: '', vehiclePlate: '', phone: '' };
const messageOf = (cause: unknown) =>
  (cause as { data?: { message?: string } })?.data?.message || 'Chưa xác định được kết quả. Thử lại đúng thao tác đã gửi.';

/** Field errors for the handover form; an empty object means it can be sent. */
export function handoverErrors(fields: HandoverFields): Errors {
  const errors: Errors = {};
  if (!fields.recipientName.trim()) errors.recipientName = 'Nhập tên người nhận hàng.';
  if (!fields.vehiclePlate.trim()) errors.vehiclePlate = 'Nhập biển số xe.';
  const phone = fields.phone.replace(/[\s.-]/g, '');
  if (!phone) errors.phone = 'Nhập số điện thoại.';
  else if (!/^(\+84|0)\d{9,10}$/.test(phone)) errors.phone = 'Số điện thoại không hợp lệ.';
  return errors;
}

/**
 * "Bàn giao" on the transfer detail page (30/11/2026): the storekeeper hands the picked goods to the carrier by entering
 * who receives them, the vehicle plate and a phone number. Xác nhận confirms the open pick task with the planned bins,
 * which posts the dispatch and records the handover. The phone is stored as the handover's driver phone.
 */
export function HandoverDialog({ tasks, open, onClose, onDone }: { tasks: Task[]; open: boolean; onClose: () => void; onDone: () => void }) {
  const [fields, setFields] = useState<HandoverFields>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [taskId, setTaskId] = useState('');
  const [confirm, state] = useConfirmTransferTaskMutation();
  const retry = useRetryableCommand();
  const busy = state.isLoading;
  const task = tasks.find((row) => row.id === taskId) ?? tasks[0];

  const close = () => { if (busy) return; setFields(empty); setErrors({}); setError(''); onClose(); };
  const set = (key: keyof HandoverFields, value: string) => { setFields({ ...fields, [key]: value }); setErrors({ ...errors, [key]: undefined }); };
  const submit = async () => {
    if (!task) return;
    const found = retry.uncertain ? {} : handoverErrors(fields);
    setErrors(found);
    if (Object.keys(found).length) return;
    setError('');
    const body = {
      idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
      recipientName: fields.recipientName.trim(), vehiclePlate: fields.vehiclePlate.trim(), driverPhone: fields.phone.trim(),
    };
    try {
      await retry.run('handover-' + task.id, { id: task.id, body }, (payload) => confirm(payload).unwrap());
      setFields(empty);
      onDone();
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const field = (key: keyof HandoverFields, label: string, max: number, inputMode?: 'tel') => (
    <div className="space-y-1">
      <label htmlFor={'handover-' + key} className="block text-xs font-semibold text-text-main">{label} <span className="text-text-danger">*</span></label>
      <Input id={'handover-' + key} aria-label={label} maxLength={max} inputMode={inputMode} disabled={busy || retry.uncertain}
        status={errors[key] ? 'error' : undefined} value={fields[key]} onChange={(event) => set(key, event.target.value)} />
      {errors[key] && <p role="alert" className="m-0 text-sm font-medium text-text-danger">{errors[key]}</p>}
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Bàn giao hàng"
      icon={<CarOutlined aria-hidden="true" />}
      destroyOnHidden
      footer={(
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={close}>Đóng</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận'}</Button>
        </div>
      )}
    >
      <div className="space-y-3 pt-3">
        <p className="m-0 text-sm text-text-secondary">Hàng được lấy theo các ô trên phiếu xuất và giao cho người nhận. Sau khi xác nhận, hàng chuyển sang trạng thái đang vận chuyển.</p>
        {tasks.length > 1 && (
          <div className="space-y-1">
            <label htmlFor="handover-task" className="block text-xs font-semibold text-text-main">Nhiệm vụ lấy hàng</label>
            <Select id="handover-task" aria-label="Nhiệm vụ lấy hàng" className="w-full" disabled={busy || retry.uncertain} value={task?.id}
              options={tasks.map((row) => ({ value: row.id, label: row.documentNo }))} onChange={(value: string) => setTaskId(value)} />
          </div>
        )}
        {field('recipientName', 'Tên người nhận hàng', 160)}
        <div className="grid gap-3 sm:grid-cols-2">
          {field('vehiclePlate', 'Biển số xe', 20)}
          {field('phone', 'Số điện thoại', 30, 'tel')}
        </div>
        {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại sẽ kiểm tra đúng lần bàn giao đã gửi." />}
        {error && <Alert type="error" showIcon title={error} />}
      </div>
    </Dialog>
  );
}
