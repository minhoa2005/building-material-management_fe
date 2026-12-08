import { downloadEvidenceFile } from '../../downloadEvidenceFile';
import { AppstoreOutlined, FileTextOutlined, HistoryOutlined, PaperClipOutlined } from '@ant-design/icons';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { issuePath } from '@features/goods-issues/presentation';
import { Alert, Button, Card, Input, Modal, Empty, Space, Table, Tabs, Tag, message } from '@shared/ui';
import { type Line, type WorkflowDocument, useLazyWorkflowEvidenceQuery, useWorkflowCommandMutation } from '../../api';
import { EvidenceUpload, errorText, historyNote, status, statusColor } from '../../workflow-ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { formatDate } from '@shared/lib';
import { useReturnQuantityDisplay } from '../../WorkflowQuantity';
import { ReturnProductCell } from '../../ReturnProductCell';

import { customerInspectionBatches, customerInspectionReceipts, supplierInspectionIssues } from './inspectionDocuments';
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
  SUBMIT_DRAFT_SR: 'Gửi đề nghị trả NCC cho chủ cửa hàng',
  REVIEW_SR_REQUEST: 'Chủ cửa hàng xét đề nghị trả NCC',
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

const documentKindLabels: Record<string, string> = {
  CUSTOMER_RETURN: 'Phiếu nhập hàng khách trả',
  GI_SUPPLIER_RETURN: 'Phiếu xuất trả NCC',
  CUSTODY_RELEASE: 'Phiếu xuất hàng tạm giữ',
  CUSTODY_RECEIPT: 'Phiếu tạm giữ',
  REVERSAL: 'Phiếu hoàn tác',
  FAILED_DELIVERY: 'Phiếu nhập giao thất bại',
  STOCK_SCRAP: 'Phiếu tiêu hủy',
  STOCK_QUALITY_CHANGE: 'Phiếu đổi chất lượng',
  INSPECTION: 'Phiếu kiểm hàng',
};

const acknowledgementOutcomes: Record<string, string> = {
  ACCEPTED: 'Chấp nhận',
  REJECTED: 'Từ chối / tranh chấp',
  DAMAGED: 'Hỏng',
};

function stockDocumentPath(document: WorkflowDocument) {
  if (document.documentKind === 'CUSTOMER_RETURN') return `/receipts/${encodeURIComponent(document._id)}?kind=CUSTOMER_RETURN`;
  if (document.documentKind === 'CUSTODY_RECEIPT') return '/custody-receipts/' + encodeURIComponent(document._id);
  if (document.documentKind === 'FAILED_DELIVERY') return `/receipts/${encodeURIComponent(document._id)}?kind=FAILED_DELIVERY`;
  if (['GI_SUPPLIER_RETURN', 'CUSTODY_RELEASE'].includes(document.documentKind)) return issuePath(document._id);
}

type InspectionRow = {
  id: string;
  sequence: number;
  at?: string;
  note?: string;
  status: string;
  color: string;
  path?: string;
  quantities: { id: string; item?: Line; text: string }[];
  documents: WorkflowDocument[];
};

export function WorkflowRecordTabs({ doc, requestItems, agreementHistory, inspectionDetails, activeTab, onTabChange, reversal, postingDraftResource, customerInspectionPath, supplierInspectionPath, canUploadEvidence, onUploaded }: {
  doc: WorkflowDocument;
  requestItems?: ReactNode;
  agreementHistory?: ReactNode;
  inspectionDetails?: ReactNode;
  activeTab?: string;
  onTabChange?: (key: string) => void;
  customerInspectionPath?: string;
  supplierInspectionPath?: string;
  reversal?: 'supplier' | 'customer';
  postingDraftResource?: 'supplier-returns' | 'customer-returns';
  canUploadEvidence: boolean;
  onUploaded: () => void;
}) {
  const { format: quantityLabel } = useReturnQuantityDisplay();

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
  const documents = (doc.linkedDocuments ?? []).flatMap(link => link.document ? [{ ...link, document: link.document }] : []);
  const inspectionPath = (path: string | undefined, id: string) => path && `${path}?inspectionRecord=${encodeURIComponent(id)}`;
  const items = new Map([...(doc.lines ?? []), ...(doc.retiredInspectionLines ?? [])].map(item => [item._id, item]));
  const replaced = new Set(doc.inspectionCorrections?.map(record => record.returnVersion));
  const inspectionRows: InspectionRow[] = customerInspectionBatches(doc).map(({ batch, sequence }) => {
    const first = batch[0];
    const corrected = replaced.has(first.returnVersion ?? -1);
    return {
      id: first._id, sequence, at: first.inspectedAt,
      status: corrected ? 'Đã thay kết quả' : 'Đã chốt kiểm',
      color: corrected ? 'default' : 'success', path: inspectionPath(customerInspectionPath, first._id),
      quantities: batch.flatMap(record => {
        const item = items.get(record.returnLineId);
        return record.portions.map((portion, index) => ({
          id: `${record._id}-${index}`,
          item, text: item ? quantityLabel(portion.quantityBase || '0', item) : portion.quantityBase || '0',
        }));
      }),
      documents: customerInspectionReceipts(doc, batch),
    };
  });
  for (const [index, record] of (doc.preDispatchInspections ?? []).entries()) {
    inspectionRows.push({
      id: record._id, sequence: index + 1, at: record.inspectedAt, note: record.note,
      status: { DRAFT: 'Bản nháp', CONFIRMED: 'Đã chốt kiểm', DISPATCHED: 'Đã dùng để xuất', CANCELLED: 'Đã hủy' }[record.status],
      color: ['CONFIRMED', 'DISPATCHED'].includes(record.status) ? 'success' : 'default',
      path: inspectionPath(supplierInspectionPath, record._id),
      quantities: record.lines.map(line => {
        const item = items.get(line.itemId);
        return { id: line.itemId, item, text: [item ? quantityLabel(line.qtyBase, item) : line.qtyBase, line.condition].filter(Boolean).join(' · ') };
      }),
      documents: supplierInspectionIssues(doc, record),
    });
  }
  const panelCard = { className: 'min-w-0 rounded-md border-border-divider' };
  const stockDocuments = <Card {...panelCard}><div className="space-y-3">
        {drafts.length > 0 && <Button variant="outline" onClick={() => { setCancelError(''); setCancelOpen(true); }}>Hủy chứng từ kho nháp</Button>}
        <Table rowKey={row => row.document._id} dataSource={documents} pagination={false} bordered scroll={{ x: 680 }}
          locale={{ emptyText: 'Chưa có chứng từ liên quan' }} columns={[
            { title: 'Loại phiếu', render: (_, { document }) => <Tag>{documentKindLabels[document.documentKind] || 'Chứng từ kho'}</Tag> },
            { title: 'Số phiếu', render: (_, { document }) => {
              const path = stockDocumentPath(document);
              return path ? <Link to={path}>{document.documentNo}</Link> : document.documentNo;
            } },
            { title: 'Trạng thái', render: (_, { document }) => <Tag color={statusColor(document.workflowStatus)}>{status(document.workflowStatus)}</Tag> },
            { title: 'Thời điểm', render: (_, { document }) => formatDate(document.occurredAt || document.createdAt, 'Asia/Ho_Chi_Minh') || '—' },
            { title: 'Thao tác', render: (_, { document, relationCode }) => {
              const path = stockDocumentPath(document);
              return <Space wrap>
                {path && <Button size="small" to={path}>Xem</Button>}
                {reversal && document.workflowStatus === 'POSTED' &&
                  (reversal === 'supplier' ? relationCode === 'SUPPLIER_RETURN_DISPATCH' : document.documentKind === 'CUSTOMER_RETURN') &&
                  <Button size="small" variant="outline" onClick={() => setPosting(document)}>Hoàn tác</Button>}
              </Space>;
            } },
          ]} expandable={{
            rowExpandable: row => Boolean(row.lines?.length || row.document.acknowledgements?.length),
            expandIcon: ({ expanded, onExpand, record, expandable }) => expandable && <button
              type="button" className="h-6 w-6 rounded border border-border-divider bg-white" aria-expanded={expanded}
              aria-label={expanded ? 'Thu gọn chi tiết' : 'Mở chi tiết'} onClick={event => onExpand(record, event)}>
              {expanded ? '−' : '+'}
            </button>,
            expandedRowRender: ({ document, lines }) => <div className="space-y-2">
              {lines?.length ? <Table rowKey="_id" size="small" dataSource={lines} pagination={false} columns={[
                { title: 'Tên hàng hóa', render: (_, line) => <ReturnProductCell line={line} /> },
                { title: 'Số lô', render: (_, line) => line.lotCode || doc.lines?.find(item => item.lotId === line.lotId)?.lotCode || '—' },
                { title: 'Số lượng', render: (_, line) => quantityLabel(line.qtyBase, line) },
              ]} /> : null}
              {document.acknowledgements && document.acknowledgements.length > 0 &&
                <Table rowKey={row => row.line._id} size="small" pagination={false} scroll={{ x: 780 }}
                  dataSource={document.acknowledgements.flatMap(ack => (ack.lines ?? []).map(line => ({ ack, line })))}
                  columns={[
                    { title: 'Biên nhận', width: 205, render: (_, { ack }) => <div className="space-y-1 break-words">
                      <div>{ack.documentNo}</div>
                      <Tag color={statusColor(ack.workflowStatus)}>{status(ack.workflowStatus)}</Tag>
                      <div className="text-xs text-text-secondary">{formatDate(ack.header?.recordedAt || ack.occurredAt, 'Asia/Ho_Chi_Minh') || '—'}</div>
                    </div> },
                    { title: 'Dòng phiếu xuất', width: 245, render: (_, { line }) => {
                      const index = lines?.findIndex(item => item._id === line.details?.dispatchLineId) ?? -1;
                      const dispatchLine = lines?.[index];
                      return <div className="space-y-1">
                        <ReturnProductCell line={dispatchLine ?? line} />
                        <div className="text-xs text-text-secondary">
                          {dispatchLine ? `Dòng ${dispatchLine.lineNo ?? index + 1}` : '—'}
                          {dispatchLine?.lotCode && ` · ${dispatchLine.lotCode}`}
                        </div>
                      </div>;
                    } },
                    { title: 'Số lượng xác nhận', width: 126, align: 'right', render: (_, { line }) => quantityLabel(line.qtyBase, line) },
                    { title: 'Kết quả NCC', width: 130, render: (_, { line }) => acknowledgementOutcomes[line.details?.outcome ?? ''] ?? '—' },
                    { title: 'Ghi chú biên nhận', render: (_, { ack }) => <span className="whitespace-pre-wrap break-words">{ack.note || '—'}</span> },
                  ]} />}
            </div>,
          }} />
      </div></Card>;
  const inspections = inspectionRows.length > 0 && <Card {...panelCard} title={`Các đợt kiểm (${inspectionRows.length})`}><Table rowKey="id" dataSource={inspectionRows} pagination={false} bordered scroll={{ x: 680 }}
          locale={{ emptyText: 'Chưa có đợt kiểm' }} columns={[
            { title: 'Đợt kiểm', render: (_, row) => <div>
              <div>Đợt {row.sequence}</div>
              {row.note && <div className="text-sm text-text-secondary">{row.note}</div>}
            </div> },
            { title: 'Thời điểm', render: (_, row) => formatDate(row.at, 'Asia/Ho_Chi_Minh') || '—' },
            { title: 'Thực kiểm', render: (_, row) => row.quantities.map(({ id, item, text }) =>
              <div key={id} className="my-1">{item && <ReturnProductCell line={item} />}<div className="text-xs text-text-secondary">{text}</div></div>) },
            { title: 'Trạng thái', render: (_, row) => <Tag color={row.color}>{row.status}</Tag> },
            { title: 'Phiếu nhập / xuất', render: (_, row) => row.documents.length ? <Space wrap>
              {row.documents.map(document => <Link key={document._id} to={stockDocumentPath(document)!}>
                {document.documentNo} · {status(document.workflowStatus)}
              </Link>)}
            </Space> : '—' },
            { title: 'Thao tác', render: (_, row) => row.path && <Button size="small" to={row.path}>Xem phiếu kiểm</Button> },
          ]} /></Card>;
  const evidenceCount = doc.evidence?.length ?? 0;
  const evidence = <Card {...panelCard} title={requestItems ? `Chứng cứ (${evidenceCount})` : undefined}>
        {!evidenceCount && !requestItems && <Empty description="Chưa có chứng cứ" />}
        {!evidenceCount && requestItems && !canUploadEvidence && <div className="text-sm text-text-secondary">Chưa có chứng cứ</div>}

        <Space wrap>
          {doc.evidence?.map((x, i) => (
            <Button
              key={x._id || x.id}
              onClick={async () => {
                try {
                  const result = await getEvidence({ id: doc._id, evidenceId: x._id || x.id || '' }).unwrap();
                  await downloadEvidenceFile(result.url, x.originalName, x.mediaType);
                } catch (error) {
                  message.error(errorText(error));
                }
              }}
            >
              {x.originalName || `${x.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh'} ${i + 1}`}
            </Button>
          ))}
        </Space>
        {canUploadEvidence && <div className={evidenceCount ? 'mt-4' : undefined}>
          <EvidenceUpload documentId={doc._id} onUploaded={onUploaded} />
        </div>}
      </Card>;
  const history = <Card {...panelCard} title={requestItems ? 'Lịch sử thao tác' : undefined}>
        {!doc.history?.length && <Empty description="Chưa có lịch sử thao tác" />}

        {doc.history?.map((x) => (
          <div key={x._id ?? `${x.eventAt}-${x.action}-${x.details}`} className="grid gap-1 border-b border-border-divider py-3 text-sm last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-4">
            <div className="min-w-0">
              <div className="font-medium">{historyLabels[x.action] || x.action}</div>
              {x.actorSnapshot?.username && <div className="text-xs text-text-secondary">{x.actorSnapshot.username}</div>}
              {historyNote(x.details) && <div className="mt-1 break-words text-text-secondary">{historyNote(x.details)}</div>}
            </div>
            <time className="shrink-0 text-text-secondary" dateTime={x.eventAt}>
              {formatDate(x.eventAt, 'Asia/Ho_Chi_Minh') || '—'}
            </time>
          </div>
        ))}

      </Card>;
  const tabs = <Tabs className={requestItems ? 'status-tabs-wrap' : undefined}
    defaultActiveKey={requestItems ? 'items' : 'evidence'} activeKey={activeTab} onChange={onTabChange} items={[
      ...(requestItems ? [{ key: 'items', icon: <AppstoreOutlined aria-hidden />, label: 'Tiến độ mặt hàng',
        children: ['CUSTOMER_RETURN', 'SUPPLIER_RETURN'].includes(doc.documentKind)
          ? <Card className="rounded-md border border-border-divider bg-bg-card shadow-2xs">
            <div className="space-y-4">
              <h2 className="m-0 font-semibold text-text-main text-(length:--font-size-lg)">Tiến độ từng dòng hàng ({doc.lines?.length ?? 0})</h2>
              {requestItems}
            </div>
          </Card>
          : <Card {...panelCard}><div className="mb-3 font-semibold">Tiến độ từng dòng hàng</div>{requestItems}</Card> }] : []),
      { key: 'documents', icon: <FileTextOutlined aria-hidden />,
        label: `Chứng từ liên quan (${documents.length + (requestItems ? inspectionRows.length : 0)})`,
        children: requestItems && (inspections || inspectionDetails)
          ? <div className="space-y-4">{inspections}{(documents.length > 0 || !inspections) && stockDocuments}{inspectionDetails}</div>
          : stockDocuments },
      ...(!requestItems ? [{ key: 'evidence', icon: <PaperClipOutlined aria-hidden />, label: `Chứng cứ (${evidenceCount})`, children: evidence }] : []),
      { key: 'history', icon: <HistoryOutlined aria-hidden />, label: requestItems ? 'Lịch sử & chứng cứ' : `Lịch sử (${doc.history?.length || 0})`,
        children: requestItems ? <div className="space-y-4">
          <div className="grid items-start gap-4 lg:grid-cols-2">{history}{evidence}</div>{agreementHistory}
        </div> : history },
    ]} />;
  return <div className="min-w-0">
    {tabs}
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
  </div>;
}
