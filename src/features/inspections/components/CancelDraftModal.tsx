import { useRef, useState } from 'react';
import { Alert, Modal } from '@shared/ui';
import { commandError, uncertainCommand } from '@shared/lib/commandReceipt';

export function CancelDraftModal({ title, onClose, submit }: {
  title: string;
  onClose: () => void;
  submit: (reason: string, operationKey: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(false);
  const pending = useRef<{ reason: string; key: string; submit: typeof submit } | undefined>(undefined);
  const confirm = async () => {
    if (busy || !reason.trim()) return;
    pending.current ??= { reason: reason.trim(), key: crypto.randomUUID(), submit };
    setBusy(true);
    try {
      await pending.current.submit(pending.current.reason, pending.current.key);
      onClose();
    } catch (failure) {
      const uncertain = uncertainCommand(failure);
      if (!uncertain) pending.current = undefined;
      setRetry(uncertain);
      setError(commandError(failure, uncertain ? 'Chưa xác định kết quả. Hãy thử lại thao tác.' : 'Không thể thực hiện thao tác.'));
    } finally {
      setBusy(false);
    }
  };
  return <Modal open title={title} onCancel={onClose} onOk={() => void confirm()}
    closable={!busy && !retry} maskClosable={false} keyboard={!busy && !retry}
    okText={retry ? 'Thử lại' : 'Xác nhận'} cancelText="Đóng" confirmLoading={busy}
    cancelButtonProps={{ disabled: busy || retry }} okButtonProps={{ disabled: !reason.trim() }}>
    {error && <Alert type="error" message={error} />}
    <label className="block space-y-1">
      <span>Lý do *</span>
      <textarea className="w-full rounded-sm border border-border-standard p-2" rows={3} value={reason}
        disabled={busy || retry} maxLength={2000} onChange={e => setReason(e.target.value)} />
    </label>
  </Modal>;
}
