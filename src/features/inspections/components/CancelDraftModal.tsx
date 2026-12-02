import { useRef, useState } from 'react';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { Alert, Input, Modal, message } from '@shared/ui';
import { uncertainCommand } from '@shared/lib/commandReceipt';

export function CancelDraftModal({ title, onClose, submit }: {
  title: string;
  onClose: () => void;
  submit: (reason: string, operationKey: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const error = !reason.trim() ? 'Vui lòng nhập lý do.' : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(false);
  const pending = useRef<{ reason: string; key: string; submit: typeof submit } | undefined>(undefined);
  const confirm = async () => {
    if (busy) return;
    if (!pending.current) {
      setSubmitted(true);
      if (error) { focusFirstFieldError(); return; }
    }
    pending.current ??= { reason: reason.trim(), key: crypto.randomUUID(), submit };
    setBusy(true);
    try {
      await pending.current.submit(pending.current.reason, pending.current.key);
      onClose();
    } catch (failure) {
      const uncertain = uncertainCommand(failure);
      if (!uncertain) pending.current = undefined;
      setRetry(uncertain);
      if (failure instanceof Error) message.error(failure.message);
    } finally {
      setBusy(false);
    }
  };
  return <Modal open title={title} onCancel={onClose} onOk={() => void confirm()}
    closable={!busy && !retry} maskClosable={false} keyboard={!busy && !retry}
    okText={retry ? 'Thử lại' : 'Xác nhận'} cancelText="Đóng" confirmLoading={busy}
    cancelButtonProps={{ disabled: busy || retry }}>
    {retry && <Alert type="warning" message="Chưa xác định kết quả. Hãy thử lại cùng thao tác." />}
    <div>
      <label htmlFor="cancel-draft-reason" className="mb-1 block">Lý do *</label>
      <FieldError error={submitted ? error : undefined}>{(aria) => <Input.TextArea
        {...aria} id="cancel-draft-reason" aria-required="true" status={aria["aria-invalid"] ? "error" : undefined}
        rows={3} value={reason} disabled={busy || retry} maxLength={2000} onChange={e => setReason(e.target.value)}
      />}</FieldError>
    </div>
  </Modal>;
}
