import { useState } from 'react';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useWorkflowCommandMutation, type WorkflowDocument } from '../../api';
import { errorText } from '../../workflow-ui';

export function ReturnWithdrawAction({ doc, supplier, refresh }: { doc: WorkflowDocument; supplier: boolean; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const attempt = useCommandAttempt<{ expectedVersion: number; idempotencyKey: string; note: string }>();
  async function withdraw() {
    setError('');
    try {
      await attempt.run(() => ({ expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), note: note.trim() }),
        body => run({ path: `${supplier ? 'supplier-returns' : 'customer-returns'}/${encodeURIComponent(doc._id)}/withdraw`, body }).unwrap());
      setOpen(false);
      refresh();
    } catch (cause) { setError(errorText(cause)); }
  }
  return <>
    <Button variant="danger-outline" onClick={() => setOpen(true)}>Thu hồi đề nghị</Button>
    <Modal title={`Thu hồi ${doc.documentNo}`} open={open} okText="Xác nhận thu hồi" cancelText="Quay lại"
      confirmLoading={isLoading} okButtonProps={{ danger: true, disabled: !note.trim() }}
      closable={!attempt.retry && !isLoading} cancelButtonProps={{ disabled: attempt.retry || isLoading }}
      onCancel={() => { if (!isLoading && !attempt.retry) setOpen(false); }} onOk={() => void withdraw()}>
      <p>{supplier ? 'Hệ thống sẽ giải phóng lượng hàng đang giữ cho đề nghị này.' : 'Hệ thống sẽ giải phóng lượng đang chiếm trong hạn mức trả hàng của khách.'}</p>
      <label className="block">Lý do thu hồi
        <Input.TextArea aria-label="Lý do thu hồi" value={note} maxLength={2000} disabled={isLoading || attempt.retry}
          onChange={event => setNote(event.target.value)} />
      </label>
      {error && <Alert type="error" message={error} />}
    </Modal>
  </>;
}
