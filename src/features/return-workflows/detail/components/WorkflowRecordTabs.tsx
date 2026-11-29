import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { issuePath } from '@features/goods-issues/presentation';
import { Alert, Button, Card, Input, Modal, Empty, Space, Tabs, Tag, message } from '@shared/ui';
import { type WorkflowDocument, useLazyWorkflowEvidenceQuery, useWorkflowCommandMutation } from '../../api';
import { EvidenceUpload, errorText, historyNote, status, statusColor } from '../../workflow-ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { formatDate } from '@shared/lib';
import { quantityLabel } from '../../WorkflowQuantity';

import { ReturnReversalDialog } from './ReturnReversalDialog';

const historyLabels: Record<string, string> = {
  CREATE_CR: 'Tạo đề nghị khách trả hàng',
  INSPECT_CR: 'Kiểm tra hàng khách trả',
  REASSESS_CR: 'Bổ sung kết quả kiểm tra',
  DECIDE_CR: 'Quyết định đề nghị khách trả',
  EXCEPTION_CR: 'Phê duyệt ngoại lệ trả hàng',
  RECEIVE_CR: 'Nhận hàng khách trả',
  HANDBACK_CR: 'Bàn giao hàng từ chối trả',
  CREATE_FD: 'Ghi nhận giao thất bại',
  INSPECT_FD: 'Kiểm tra hàng giao thất bại',
  RECEIVE_FD: 'Nhận hàng giao thất bại',
  CREATE_SR: 'Tạo đề nghị trả nhà cung cấp',
  WITHDRAW_CR: 'Thu hồi đề nghị khách trả',
  SHORT_CLOSE_CR: 'Chốt thiếu lượng khách chưa mang đến',
  WITHDRAW_SR: 'Thu hồi đề nghị trả nhà cung cấp',
  AGREEMENT_SR: 'Xác minh thỏa thuận nhà cung cấp',
  DISPATCH_SR: 'Xuất trả nhà cung cấp',
  ACK_SR: 'Ghi nhận phản hồi nhà cung cấp',
  SAVE_CR_RECEIPT_DRAFT: 'Lưu nháp phiếu nhập trả',
  SAVE_SR_DISPATCH_DRAFT: 'Lưu nháp phiếu xuất trả NCC',
  CANCEL_CR_RECEIPT_DRAFT: 'Hủy nháp phiếu nhập trả',
  CANCEL_SR_DISPATCH_DRAFT: 'Hủy nháp phiếu xuất trả NCC',
  DRAFT_INSPECT_CR: 'Lưu nháp kiểm hàng khách trả',
  CANCEL_INSPECT_DRAFT_CR: 'Hủy nháp kiểm hàng khách trả',
  REVERSE_CR_RECEIPT: 'Hoàn tác phiếu nhập hàng khách trả',
  DRAFT_INSPECT_SR: 'Lưu nháp kiểm hàng trả NCC',
  CONFIRM_INSPECT_SR: 'Chốt kiểm hàng trả NCC',
  UNDO_INSPECT_SR: 'Hoàn tác chốt kiểm hàng trả NCC',
  CANCEL_INSPECT_SR: 'Hủy nháp kiểm hàng trả NCC',
  REVERSE_SR_DISPATCH: 'Hoàn tác phiếu xuất trả NCC',
  SHORT_CLOSE_SR: 'Chốt thiếu trả nhà cung cấp',
  CLOSE_SR: 'Đối chiếu và đóng đề nghị trả',
  CREATE_DEFECT: 'Ghi nhận hàng lỗi',
  PROPOSE_DEFECT: 'Đề xuất xử lý hàng lỗi',
  DECIDE_DEFECT: 'Quyết định xử lý hàng lỗi',
  EXECUTE_DEFECT: 'Ghi nhận xử lý hàng lỗi',
};

export function WorkflowRecordTabs({ doc, progress, reversal, postingDraftResource, customerInspectionPath, canUploadEvidence, onUploaded }: {
  doc: WorkflowDocument;
  progress?: ReactNode;
  customerInspectionPath?: string;
  reversal?: 'supplier' | 'customer';
  postingDraftResource?: 'supplier-returns' | 'customer-returns';
  canUploadEvidence: boolean;
  onUploaded: () => void;
}) {
  const [posting, setPosting] = useState<WorkflowDocument>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelDraft, { isLoading }] = useWorkflowCommandMutation();
  const cancelAttempt = useCommandAttempt<{ expectedVersion: number; idempotencyKey: string; note: string }>();
  const isStockDraft = (link: NonNullable<WorkflowDocument['linkedDocuments']>[number]) =>
    link.document?.workflowStatus === 'DRAFT' && (postingDraftResource === 'customer-returns'
      ? link.document.documentKind === 'CUSTOMER_RETURN' : link.relationCode === 'SUPPLIER_RETURN_DISPATCH');
  const drafts = postingDraftResource ? doc.linkedDocuments?.filter(isStockDraft) ?? [] : [];
  async function cancel() {
    if (!postingDraftResource) return;
    setCancelError('');
    try {
      await cancelAttempt.run(() => ({ expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), note: cancelReason.trim() }),
        body => cancelDraft({ path: `${postingDraftResource}/${encodeURIComponent(doc._id)}/posting-draft/cancel`, body }).unwrap());
      setCancelOpen(false);
      setCancelReason('');
      onUploaded();
    } catch (error) { setCancelError(errorText(error)); }
  }
  const [getEvidence] = useLazyWorkflowEvidenceQuery();
  const customerBatches = [...new Map((doc.inspections ?? []).map(row => [row.returnVersion ?? row._id, row])).values()];
  const replacedChecks = new Set(doc.inspectionCorrections?.map(row => row.returnVersion));
  return <Card className="rounded-xl border-border-divider shadow-xs">
    <Tabs defaultActiveKey={progress ? 'progress' : 'evidence'} items={[
      ...(progress ? [{ key: 'progress', label: 'Tiến độ mặt hàng', children: progress }] : []),
      { key: 'evidence', label: `Chứng cứ (${doc.evidence?.length || 0})`, children: <div className="space-y-4">
        {!doc.evidence?.length && <Empty description="Chưa có chứng cứ" />}

        <Space wrap>
          {doc.evidence?.map((x, i) => (
            <Button
              key={x._id || x.id}
              onClick={async () => {
                try {
                  const result = await getEvidence({ id: doc._id, evidenceId: x._id || x.id || '' }).unwrap();
                  window.open(result.url, '_blank', 'noopener,noreferrer');
                } catch (error) {
                  message.error(errorText(error));
                }
              }}
            >
              {x.originalName || `${x.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh'} ${i + 1}`}
            </Button>
          ))}
        </Space>
        <div className="mt-4">
          {canUploadEvidence && <EvidenceUpload documentId={doc._id} onUploaded={onUploaded} />}
        </div>

      </div> },
      ...(customerInspectionPath && customerBatches.length ? [{
        key: 'customer-inspections', label: 'Phiếu kiểm (' + customerBatches.length + ')',
        children: <ul className="m-0 list-none divide-y divide-border-divider p-0">
          {customerBatches.map(row => <li key={row._id} className="flex flex-wrap items-center gap-2 py-2">
            <Link to={customerInspectionPath + '?inspectionRecord=' + encodeURIComponent(row._id)}>
              {row.inspectedAt ? formatDate(row.inspectedAt, 'Asia/Ho_Chi_Minh') : 'Xem phiếu kiểm'}
            </Link>
            <Tag color={replacedChecks.has(row.returnVersion ?? 0) ? 'default' : 'success'}>
              {replacedChecks.has(row.returnVersion ?? 0) ? 'Đã thay kết quả' : 'Đã chốt kiểm'}
            </Tag>
          </li>)}
        </ul>,
      }] : []),
      ...(doc.preDispatchInspections?.length ? [{
        key: 'inspections', label: `Phiếu kiểm (${doc.preDispatchInspections.length})`, children: <div className="space-y-4">
          {doc.preDispatchInspections.map((record, index) => <section key={record._id} className="border-b border-border-divider pb-4">
            <h3 className="font-semibold">Lần kiểm {index + 1} · {({ DRAFT: 'Bản nháp', CONFIRMED: 'Đã chốt kiểm', DISPATCHED: 'Đã dùng để xuất', CANCELLED: 'Đã hủy' })[record.status]}</h3>
            <p>{record.note}</p>
            {record.lines.map(checked => {
              const item = doc.lines?.find(line => line._id === checked.itemId);
              return <div key={checked.itemId}>{item?.productNameSnapshot} · {item?.lotCode} · {item ? quantityLabel(checked.qtyBase, item) : checked.qtyBase} · {checked.condition}</div>;
            })}
            {record.dispatchIds?.map(id => <div key={id}>{id}{record.reversedDispatchIds?.includes(id) && ' · Đã hoàn tác'}</div>)}
          </section>)}
        </div>,
      }] : []),
      { key: 'documents', label: `Chứng từ liên quan (${doc.linkedDocuments?.length || 0})`, children: <div>
        {!doc.linkedDocuments?.length && <Empty description="Chưa có chứng từ liên quan" />}

        {drafts.length > 0 && <Space wrap>
          {postingDraftResource === 'customer-returns' &&
            <Button to={`/receipts/${encodeURIComponent(drafts[0].document!._id)}?kind=CUSTOMER_RETURN`}>Mở phiếu nhập nháp</Button>}
          <Button variant="outline" onClick={() => { setCancelError(''); setCancelOpen(true); }}>Hủy chứng từ kho nháp</Button>
        </Space>}

        {doc.linkedDocuments?.map((x, i) => (
          <div key={i} className="py-2 border-b border-border-divider last:border-b-0">
            {doc.documentKind === 'SUPPLIER_RETURN' && x.relationCode === 'SUPPLIER_RETURN_DISPATCH' && x.document
              ? <Link to={issuePath(x.document._id)}>{x.document.documentNo}</Link>
              : <span className="font-medium">{x.document?.documentNo}</span>}, {x.relationCode},{' '}
            <Tag color={statusColor(x.document?.workflowStatus || '')}>{status(x.document?.workflowStatus || '')}</Tag>
            {reversal && x.document?.workflowStatus === 'POSTED' && (reversal === 'supplier' ? x.relationCode === 'SUPPLIER_RETURN_DISPATCH' : x.document.documentKind === 'CUSTOMER_RETURN') &&
              <Button variant="outline" onClick={() => setPosting(x.document)}>Hoàn tác</Button>}
            <div className="ml-4 mt-1 text-sm text-text-secondary">
              {x.lines?.map((line) => (
                <div key={line._id}>
                  {line.productNameSnapshot}, {quantityLabel(line.qtyBase, line)}, {line.details?.outcome}
                </div>
              ))}
              {x.document?.acknowledgements?.map((ack) => (
                <div key={ack._id}>
                  Biên nhận {ack.documentNo},{' '}
                  <Tag color={statusColor(ack.workflowStatus)}>{status(ack.workflowStatus)}</Tag>,{' '}
                  {ack.lines?.map((line) => `${quantityLabel(line.qtyBase, line)} ${line.details?.outcome ?? ''}`.trim()).join(', ')}
                </div>
              ))}
            </div>
          </div>
        ))}

      </div> },
      { key: 'history', label: `Lịch sử (${doc.history?.length || 0})`, children: <div>
        {!doc.history?.length && <Empty description="Chưa có lịch sử thao tác" />}

        {doc.history?.map((x) => (
          <div key={`${x.eventAt}-${x.action}-${x.details}`} className="grid gap-1 border-b border-border-divider py-3 text-sm last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-4">
            <div className="min-w-0">
              <div className="font-medium">{historyLabels[x.action] || x.action}</div>
              {historyNote(x.details) && <div className="mt-1 break-words text-text-secondary">{historyNote(x.details)}</div>}
            </div>
            <time className="shrink-0 text-text-secondary" dateTime={x.eventAt}>
              {formatDate(x.eventAt, 'Asia/Ho_Chi_Minh') || '—'}
            </time>
          </div>
        ))}

      </div> },
    ]} />
    <Modal title="Hủy chứng từ kho nháp" open={cancelOpen} okText={cancelAttempt.retry ? 'Thử lại' : 'Xác nhận hủy'}
      confirmLoading={isLoading} okButtonProps={{ danger: true, disabled: !cancelReason.trim() }}
      onCancel={() => { if (!isLoading && !cancelAttempt.retry) { setCancelOpen(false); setCancelReason(''); } }}
      onOk={() => void cancel()}>
      <p>{drafts.map(link => link.document?.documentNo).join(', ')}</p>
      <label>Lý do hủy<Input.TextArea value={cancelReason} maxLength={2000} disabled={isLoading || cancelAttempt.retry}
        onChange={event => setCancelReason(event.target.value)} /></label>
      {cancelError && <Alert type="error" message={cancelError} />}
    </Modal>
    {posting && <ReturnReversalDialog doc={doc} posting={posting} supplier={reversal === 'supplier'}
      onClose={() => setPosting(undefined)} onDone={() => { setPosting(undefined); onUploaded(); }} />}
  </Card>;
}
