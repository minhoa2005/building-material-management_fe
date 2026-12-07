import { useState } from 'react';
import { Alert, Button, Dialog, Input, Table } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { ApprovalQtyCell, approvedFor, reviewLinesError, type ApprovedQuantities } from './TransferReviewLines';
import { useLiveTransferQuery, useReviewTransferMutation, useCancelTransferMutation } from './api';

export type ListDecision = 'APPROVE' | 'REJECT' | 'CANCEL';
const labels = { APPROVE: 'Duyệt', REJECT: 'Từ chối', CANCEL: 'Hủy yêu cầu' };

export function TransferListDecision({ id, decision, onClose }: {id: string; decision: ListDecision; onClose: () => void}) {
  const query = useLiveTransferQuery(id, { refetchOnMountOrArgChange: true });
  const transfer = query.currentData;
  const [edits, setEdits] = useState<ApprovedQuantities>({});
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [review, reviewing] = useReviewTransferMutation();
  const [cancel, cancelling] = useCancelTransferMutation();
  const retry = useRetryableCommand();
  const busy = reviewing.isLoading || cancelling.isLoading;
  const locked = busy || retry.uncertain;
  const approving = decision === 'APPROVE';
  const eligible = !!transfer && (decision === 'CANCEL'
    ? ['APPROVED','PENDING_APPROVAL','REVISION_REQUIRED'].includes(transfer.status) && !transfer.dispatches.some(d => d.status !== 'CANCELLED')
    : transfer.status === 'PENDING_APPROVAL');
  const submit = async () => {
    if (!transfer) return;
    const invalid = approving ? reviewLinesError(transfer, edits) : !reason.trim() && 'Vui lòng nhập lý do.';
    if (!retry.uncertain && invalid) { setError(invalid); return; }
    setError('');
    const common = { idempotencyKey: crypto.randomUUID(), expectedVersion: transfer.version };
    try {
      if (decision === 'CANCEL') {
        await retry.run(decision, { id, body: { ...common, reason: reason.trim() } }, payload => cancel(payload).unwrap());
      } else {
        const lines = approving ? transfer.lines.map(line => ({lineId: line.id, approvedQtyBase: approvedFor(line, edits)})) : undefined;
        await retry.run(decision, { id, body: { ...common, decision, lines, reason: approving ? undefined : reason.trim() } }, payload => review(payload).unwrap());
      }
      onClose();
    } catch (cause) {
      setError((cause as {data?: {message?: string}})?.data?.message || 'Chưa xác nhận được kết quả. Vui lòng thử lại.');
    }
  };
  return <Dialog open onClose={()=>{if (!locked) onClose();}} title={labels[decision]+' · '+(transfer?.documentNo ?? id)} width={approving ? 820 : 500}
    footer={<div className="flex flex-wrap justify-end gap-2">
      <Button disabled={locked} onClick={onClose}>Quay lại</Button>
      <Button variant={approving ? 'primary' : 'danger'} loading={busy} disabled={busy || (!retry.uncertain && (!eligible || query.isFetching || query.isError))}
        onClick={()=>void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : labels[decision]}</Button>
    </div>}>
    {query.isError ? <Alert type="error" title="Không tải được đơn chuyển kho."/> : !transfer ? <p>Đang tải đơn…</p> :
      !eligible ? <Alert type="warning" title="Đơn đã thay đổi và không còn cho phép thao tác này."/> :
      approving ? <Table rowKey="id" dataSource={transfer.lines} pagination={false} columns={[
        {title:'Sản phẩm chuyển đi',render:(_,line)=><>{line.productName}{line.lotLabel && <div>{line.lotLabel}</div>}</>},
        {title:'SL yêu cầu',render:(_,line)=>line.enteredQty+' '+line.enteredUnit},
        {title:'SL duyệt',render:(_,line)=><ApprovalQtyCell transfer={transfer} line={line} edits={edits} onChange={setEdits} disabled={locked}/>}
      ]}/> : <label className="block">Lý do {decision === 'CANCEL' ? 'hủy' : 'từ chối'}
        <Input.TextArea value={reason} maxLength={2000} disabled={locked} onChange={e=>setReason(e.target.value)}/>
      </label>}
    {error && <Alert type="error" title={error}/>}
  </Dialog>;
}
