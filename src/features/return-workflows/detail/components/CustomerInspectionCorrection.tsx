import { useState } from 'react';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useWorkflowCommandMutation, type WorkflowDocument } from '../../api';
import { errorText } from '../../workflow-ui';

export function CustomerInspectionCorrection({ doc, onDone }: { doc: WorkflowDocument; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const attempt = useCommandAttempt<{ expectedVersion: number; idempotencyKey: string; inspectionVersion: number; note: string }>();
  const correction = doc.inspectionCorrection;
  if (!correction) return null;

  const blocked = Boolean(correction.reason || correction.blockers.length);
  async function replace(inspectionVersion: number) {
    setError('');
    try {
      await attempt.run(
        () => ({ expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), inspectionVersion, note: reason.trim() }),
        body => run({ path: 'customer-returns/' + encodeURIComponent(doc._id) + '/inspection/replace', body }).unwrap(),
      );
      setOpen(false);
      onDone();
    } catch (cause) { setError(errorText(cause)); }
  }

  return <>
    <Button variant="outline" onClick={() => setOpen(true)}>Sửa kết quả kiểm</Button>
    <Modal title="Sửa kết quả kiểm" open={open} okText={attempt.retry ? 'Thử lại' : 'Mở phiếu kiểm thay thế'}
      cancelText="Quay lại" confirmLoading={isLoading} okButtonProps={{ disabled: blocked || !reason.trim() }}
      closable={!attempt.retry && !isLoading} cancelButtonProps={{ disabled: attempt.retry || isLoading }}
      onCancel={() => { if (!isLoading && !attempt.retry) setOpen(false); }}
      onOk={() => void replace(correction.inspectionVersion)}>
      {correction.reason && <Alert type="warning" showIcon message={correction.reason} />}
      {correction.blockers.map(receipt => <p key={receipt.id}>
        <Button variant="outline" to={'/receipts/' + encodeURIComponent(receipt.id) + '?kind=CUSTOMER_RETURN'}>
          {receipt.status === 'DRAFT' ? 'Hủy phiếu nhập nháp ' : 'Đảo phiếu nhập '}{receipt.documentNo}
        </Button>
      </p>)}
      {!blocked && <label className="block">Lý do sửa kết quả kiểm
        <Input.TextArea aria-label="Lý do sửa kết quả kiểm" value={reason} maxLength={2000} disabled={isLoading || attempt.retry}
          onChange={event => setReason(event.target.value)} />
      </label>}
      {error && <Alert type="error" showIcon message={error} />}
    </Modal>
  </>;
}
