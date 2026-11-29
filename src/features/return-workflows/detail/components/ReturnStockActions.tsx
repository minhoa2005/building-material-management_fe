import { useState } from 'react';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useWorkflowCommandMutation, useWorkflowDetailQuery } from '../../api';
import { errorText } from '../../workflow-ui';
import { ReturnReversalDialog } from './ReturnReversalDialog';

export function ReturnStockActions({ sourceId, documentId, supplier, draft, refresh }: {
  sourceId: string; documentId: string; supplier: boolean; draft: boolean; refresh: () => void;
}) {
  const resource = supplier ? 'supplier-returns' : 'customer-returns';
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const parent = useWorkflowDetailQuery({ resource, id: sourceId }, { skip: !open, refetchOnMountOrArgChange: true });
  const [run, { isLoading }] = useWorkflowCommandMutation();
  const attempt = useCommandAttempt<{ expectedVersion: number; idempotencyKey: string; note: string; documentId: string }>();
  const doc = parent.currentData;
  const posting = doc?.linkedDocuments?.find(row => row.document?._id === documentId)?.document;
  const mixed = supplier && (doc?.linkedDocuments?.filter(row =>
    row.relationCode === 'SUPPLIER_RETURN_DISPATCH' && row.document?.workflowStatus === 'DRAFT').length ?? 0) > 1;
  const finish = () => { setOpen(false); refresh(); };

  async function cancelDraft() {
    if (!doc || posting?.workflowStatus !== 'DRAFT') return;
    setError('');
    try {
      await attempt.run(() => ({ expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), note: note.trim(), documentId }),
        body => run({ path: `${resource}/${encodeURIComponent(sourceId)}/posting-draft/cancel`, body }).unwrap());
      finish();
    } catch (cause) { setError(errorText(cause)); }
  }

  return <>
    <Button variant="danger-outline" onClick={() => { setOpen(true); setNote(''); setError(''); }}>
      {draft ? 'Hủy phiếu nháp' : supplier ? 'Hoàn tác xuất kho' : 'Hoàn tác nhập kho'}
    </Button>
    {open && !draft && doc && posting && !parent.isFetching && !parent.error
      ? <ReturnReversalDialog doc={doc} posting={posting} supplier={supplier} onClose={() => setOpen(false)} onDone={finish} />
      : <Modal title={draft ? 'Hủy phiếu nháp' : 'Kiểm tra hoàn tác'} open={open}
          okText="Xác nhận hủy" confirmLoading={isLoading}
          okButtonProps={{ danger: true, disabled: !draft || !note.trim() || posting?.workflowStatus !== 'DRAFT' || parent.isFetching || !!parent.error }}
          cancelButtonProps={{ disabled: attempt.retry || isLoading }} closable={!attempt.retry && !isLoading}
          onCancel={() => { if (!isLoading && !attempt.retry) setOpen(false); }} onOk={() => void cancelDraft()}>
          {parent.isFetching && <p>Đang tải đề nghị nguồn…</p>}
          {parent.error && <Alert type="error" message={errorText(parent.error)} />}
          {!parent.isFetching && !parent.error && !posting && <Alert type="warning" message="Phiếu này không còn trong đề nghị nguồn." />}
          {draft && <>
            <p>{mixed ? 'Hai phiếu nháp dùng chung một lần kiểm và sẽ được hủy cùng nhau.' : 'Phiếu nháp sẽ chuyển sang Đã hủy.'}</p>
            <label className="block">Lý do hủy
              <Input.TextArea aria-label="Lý do hủy" value={note} maxLength={2000} disabled={isLoading || attempt.retry}
                onChange={event => setNote(event.target.value)} />
            </label>
          </>}
          {error && <Alert type="error" message={error} />}
        </Modal>}
  </>;
}
