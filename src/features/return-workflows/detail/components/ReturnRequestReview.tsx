import { useState } from 'react';
import { ArrowLeftOutlined, CheckOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useWorkflowCommandMutation, type WorkflowDocument } from '../../api';
import { ReturnConfirmationReferences } from '../../ReturnConfirmationReferences';
import { errorText } from '../../workflow-ui';

type Decision = 'APPROVE' | 'REVISE';
type Review = { decision: Decision; expectedVersion: number; idempotencyKey: string; reason?: string };

export function ReturnRequestReview({ doc, resource }: { doc: WorkflowDocument; resource: 'customer-returns' | 'supplier-returns' }) {
  const [decision, setDecision] = useState<Decision>();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const attempt = useCommandAttempt<Review>();
  const locked = isLoading || attempt.retry;
  const revise = decision === 'REVISE';

  function open(next: Decision) {
    setReason('');
    setError('');
    setDecision(next);
  }

  async function submit() {
    if (!decision) return;
    setError('');
    try {
      await attempt.run(() => ({ decision, expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(),
        ...(revise && { reason: reason.trim() }) }),
      body => run({ path: `${resource}/${encodeURIComponent(doc._id)}/review`, body }).unwrap());
      setDecision(undefined);
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  return <>
    <Button type="primary" onClick={() => open('APPROVE')}>Duyệt đề nghị</Button>
    <Button variant="outline" onClick={() => open('REVISE')}>Trả lại để sửa</Button>
    <Modal open={Boolean(decision)} title={revise ? 'Trả lại đề nghị để sửa' : 'Duyệt toàn bộ đề nghị'}
      closable={!locked} keyboard={!locked} maskClosable={false}
      onCancel={() => { if (!locked) setDecision(undefined); }}
      footer={<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} disabled={locked}
          onClick={() => setDecision(undefined)}>Quay lại</Button>
        <Button type="primary" leftIcon={attempt.retry ? <ReloadOutlined aria-hidden /> : <CheckOutlined aria-hidden />}
          loading={isLoading} disabled={revise && !reason.trim()} onClick={() => void submit()}>
          {attempt.retry ? 'Thử lại' : revise ? 'Xác nhận trả lại' : 'Xác nhận duyệt'}
        </Button>
      </div>}>
      <ReturnConfirmationReferences request={doc} />
      {revise ? <label className="mt-3 block">Lý do trả lại
        <Input.TextArea aria-label="Lý do trả lại" maxLength={2000} value={reason} disabled={locked}
          onChange={event => setReason(event.target.value)} />
      </label> : <p>{resource === 'supplier-returns' ? 'Kế toán sẽ xác minh thỏa thuận NCC trước khi Kho kiểm hàng.'
        : `Kho có thể bắt đầu kiểm hàng sau khi đề nghị ${doc.documentNo} được duyệt.`}</p>}
      {error && <Alert type="error" message={error} />}
    </Modal>
  </>;
}
