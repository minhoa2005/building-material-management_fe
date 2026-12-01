import { useState } from 'react';
import { CarOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Select } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useConfirmTransferTaskMutation, type TransferDetail } from './api';
import { PickQuantities, pickBody, pickError, type PickForm } from './TransferPickConfirm';

type Task = TransferDetail['tasks'][number];
export type HandoverFields = { recipientName: string; vehiclePlate: string; phone: string };
type Errors = Partial<Record<keyof HandoverFields, string>>;

const empty: HandoverFields = { recipientName: '', vehiclePlate: '', phone: '' };
const messageOf = (cause: unknown) =>
  (cause as { data?: { message?: string } })?.data?.message || 'Chưa xác định được kết quả. Thử lại đúng thao tác đã gửi.';

/** Field errors for the handover form; an empty object means it can be sent. */
export function handoverErrors(fields: HandoverFields): Errors {
  const errors: Errors = {};
  if (!fields.recipientName.trim()) errors.recipientName = 'Nhập tên người lấy hàng & bàn giao.';
  if (!fields.vehiclePlate.trim()) errors.vehiclePlate = 'Nhập biển số xe.';
  const phone = fields.phone.replace(/[\s.-]/g, '');
  if (!phone) errors.phone = 'Nhập số điện thoại.';
  else if (!/^(\+84|0)\d{9,10}$/.test(phone)) errors.phone = 'Số điện thoại không hợp lệ.';
  return errors;
}

/**
 * "Bàn giao" on the transfer detail page. It only exists once the dispatch has been created (its PICK task is open).
 * The storekeeper (1) confirms the quantities really picked, per bin, against the dispatch and (2) enters who picks and hands over the goods (stored as the handover's person),
 * the vehicle plate and a phone number. Xác nhận confirms the PICK task with those quantities, which posts the dispatch,
 * moves the goods to "đang vận chuyển" and records the handover. A lower quantity is a short pick and needs a reason.
 */
export function HandoverDialog({ tasks, requestLines, taskId: initialTaskId, open, onClose, onDone }: {
  tasks: Task[]; requestLines?: TransferDetail['lines']; taskId?: string; open: boolean; onClose: () => void; onDone: () => void;
}) {
  const [fields, setFields] = useState<HandoverFields>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [taskId, setTaskId] = useState('');
  const [pickForms, setPickForms] = useState<Record<string, PickForm>>({});
  const [confirm, state] = useConfirmTransferTaskMutation();
  const retry = useRetryableCommand();
  const busy = state.isLoading;
  const task = tasks.find((row) => row.id === (taskId || initialTaskId)) ?? tasks[0];
  const locked = busy || retry.uncertain;

  const close = () => { if (busy) return; setFields(empty); setErrors({}); setError(''); setPickForms({}); onClose(); };
  const set = (key: keyof HandoverFields, value: string) => { setFields({ ...fields, [key]: value }); setErrors({ ...errors, [key]: undefined }); };
  const pickForm = task ? pickForms[task.id] ?? {} : {};
  const submit = async () => {
    if (!task) return;
    const found = retry.uncertain ? {} : handoverErrors(fields);
    setErrors(found);
    const quantityError = retry.uncertain ? '' : pickError(task, pickForm);
    setError(quantityError);
    if (Object.keys(found).length || quantityError) return;
    const body = {
      idempotencyKey: crypto.randomUUID(), expectedVersion: task.version,
      ...pickBody(task, { ...pickForm, recipientName: fields.recipientName, vehiclePlate: fields.vehiclePlate, driverPhone: fields.phone }),
    };
    try {
      await retry.run('handover-' + task.id, { id: task.id, body }, (payload) => confirm(payload).unwrap());
      setFields(empty);
      setPickForms({});
      onDone();
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  const field = (key: keyof HandoverFields, label: string, max: number, inputMode?: 'tel') => (
    <div className="space-y-1">
      <label htmlFor={'handover-' + key} className="block text-xs font-semibold text-text-main">{label} <span className="text-text-danger">*</span></label>
      <Input id={'handover-' + key} aria-label={label} maxLength={max} inputMode={inputMode} disabled={locked}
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
      width={900}
      destroyOnHidden
      footer={(
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={close}>Đóng</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận'}</Button>
        </div>
      )}
    >
      <div className="space-y-4 pt-3">
        <p className="m-0 text-sm text-text-secondary">Xác nhận lại số lượng hàng thực tế đã lấy, rồi nhập thông tin người nhận. Sau khi xác nhận, phiếu xuất được ghi sổ và hàng chuyển sang trạng thái đang vận chuyển.</p>
        {tasks.length > 1 && (
          <div className="space-y-1">
            <label htmlFor="handover-task" className="block text-xs font-semibold text-text-main">Nhiệm vụ lấy hàng</label>
            <Select id="handover-task" aria-label="Nhiệm vụ lấy hàng" className="w-full" disabled={locked} value={task?.id}
              options={tasks.map((row) => ({ value: row.id, label: row.documentNo }))} onChange={(value: string) => setTaskId(value)} />
          </div>
        )}
        {task && (
          <section aria-label="Số lượng thực tế" className="space-y-2">
            <h3 className="m-0 text-sm font-semibold text-text-main">Số lượng hàng thực tế</h3>
            <PickQuantities key={task.id} task={task} requestLines={requestLines} form={pickForm} disabled={locked}
              onChange={(next) => { setPickForms({ ...pickForms, [task.id]: next }); setError(''); }} />
          </section>
        )}
        <section aria-label="Thông tin người nhận" className="space-y-3">
          <h3 className="m-0 text-sm font-semibold text-text-main">Thông tin bàn giao</h3>
          {field('recipientName', 'Người lấy hàng & bàn giao', 160)}
          <div className="grid gap-3 sm:grid-cols-2">
            {field('vehiclePlate', 'Biển số xe', 20)}
            {field('phone', 'Số điện thoại', 30, 'tel')}
          </div>
        </section>
        {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại sẽ kiểm tra đúng lần bàn giao đã gửi." />}
        {error && <Alert type="error" showIcon title={error} />}
      </div>
    </Dialog>
  );
}
