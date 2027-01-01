import { ReceiptPutawayAction } from './ReceiptPutawayAction';
import { useState } from 'react';
import { ArrowLeftOutlined, CheckOutlined, CloseOutlined, EditOutlined, ReloadOutlined, RollbackOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Modal, PageContainer, PageHeader, Tag, message } from '@shared/ui';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { focusFirstFieldError } from '@shared/components/FieldError';
import { CancelDraftModal } from '@features/inspections/components/CancelDraftModal';
import { ReceiptEvidence } from '../components/ReceiptEvidence';
import {
  useApproveOtherReceiptMutation,
  useCancelOtherReceiptMutation,
  usePostOtherReceiptMutation,
  useSubmitOtherReceiptMutation,
} from '../api/receiptsApi';
import type { GenericReceiptDocument } from '@shared/types/receipts/receipt.types';
import { ReceiptLinesTable } from './ReceiptLinesTable';
import { OtherReceiptReverseModal } from './OtherReceiptReverseModal';
import { getReceiptStatusTag } from './utils';

const titles = { approve: 'Phê duyệt phiếu', reject: 'Từ chối phiếu', cancel: 'Hủy phiếu nháp' };

export function OtherReceiptDetail({ receipt }: { receipt: GenericReceiptDocument }) {
  const goBack = useNavigateBack('/receipts');
  const [submit, submitting] = useSubmitOtherReceiptMutation();
  const [post, posting] = usePostOtherReceiptMutation();
  const [decide] = useApproveOtherReceiptMutation();
  const [cancel] = useCancelOtherReceiptMutation();
  const [action, setAction] = useState<keyof typeof titles>();
  const [reverseOpen, setReverseOpen] = useState(false);
  const [postConfirmOpen, setPostConfirmOpen] = useState(false);
  const [evidenceRequired, setEvidenceRequired] = useState(false);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const command = useCommandAttempt<{ action: 'submit' | 'post'; input: Parameters<typeof post>[0] }>();
  const [retryAction, setRetryAction] = useState<'submit' | 'post'>();
  const { header, capabilities, evidenceIds } = receipt;
  const status = getReceiptStatusTag(receipt.workflowStatus);
  const busy = submitting.isLoading || posting.isLoading || evidenceBusy;
  const base = (operationKey: string) => ({ id: receipt._id, expectedVersion: receipt.version, operationKey });

  const run = async (action: 'submit' | 'post') => {
    if (busy || (!command.retry && !capabilities?.[action])) return;
    if (!command.retry && action === 'submit' && !evidenceIds?.length) {
      setEvidenceRequired(true);
      focusFirstFieldError();
      return;
    }
    try {
      await command.run(() => ({ action, input: base(crypto.randomUUID()) }), args =>
        (args.action === 'submit' ? submit(args.input) : post(args.input)).unwrap());
      message.success(action === 'submit' ? 'Đã gửi duyệt' : 'Nhập kho thành công');
      if (action === 'post') setPostConfirmOpen(false);
      setRetryAction(undefined);
    } catch (error) {
      setRetryAction(action);
      if (error instanceof Error) message.error(error.message);
    }
  };
  return <PageContainer>
    <PageHeader title={receipt.documentNo} extra={<><ReceiptPutawayAction id={receipt._id} taskId={receipt.putawayTaskId} mayOpen={receipt.workflowStatus === 'POSTED' && receipt.version > 0 && capabilities?.putaway} />
      <ExcelDocumentExportButton document={receipt} title={receipt.documentNo} /></>} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-text-secondary">Kho nhập</dt><dd>{header.warehouseName ?? header.warehouseId ?? '—'}</dd></div>
          <div><dt className="text-text-secondary">Lý do nhập</dt><dd>{header.reason ?? '—'}</dd></div>
          {receipt.note && <div><dt className="text-text-secondary">Ghi chú</dt><dd>{receipt.note}</dd></div>}
        </dl>
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4">
        <Tag color={status.color}>{status.label}</Tag>
        {capabilities?.submit && <div className="mt-3 space-y-2">
          <ReceiptEvidence id={receipt._id} disabled={busy || command.retry} onBusy={setEvidenceBusy} requiredError={evidenceRequired && !evidenceIds?.length ? "Đính kèm ít nhất một bằng chứng trước khi gửi duyệt." : undefined} />
          <p className="text-text-secondary">{evidenceIds?.length ?? 0} tệp đính kèm, bắt buộc khi gửi duyệt</p>
        </div>}
      </Card>
    </div>
    <Card title="Hàng hóa"><ReceiptLinesTable lines={receipt.lines ?? []} /></Card>
    {command.retry && <Alert type="warning" message="Chưa xác định kết quả. Hãy thử lại thao tác."
      action={<Button icon={<ReloadOutlined />} disabled={busy} onClick={() => retryAction && void run(retryAction)}>Thử lại</Button>} />}
    {!command.retry && <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t border-border-divider bg-bg-card px-4 pt-3 mobile-sticky-bar sm:flex-row sm:flex-wrap sm:justify-end md:mx-0 md:rounded-md md:border md:p-3">
      {capabilities?.cancel && <Button leftIcon={<CloseOutlined />} className="w-full sm:w-auto" disabled={busy} onClick={() => setAction('cancel')}>Hủy phiếu</Button>}
      {capabilities?.edit && <Button leftIcon={<EditOutlined />} className="w-full sm:w-auto" disabled={busy}
        to={`/receipts/create?kind=OTHER&editId=${encodeURIComponent(receipt._id)}`}>Sửa nháp</Button>}
      {capabilities?.submit && <Button type="primary" leftIcon={<SendOutlined />} className="w-full sm:w-auto" loading={submitting.isLoading} disabled={busy}
        onClick={() => void run('submit')}>Gửi duyệt</Button>}
      {capabilities?.approve && <>
        <Button danger leftIcon={<CloseOutlined />} className="w-full sm:w-auto" onClick={() => setAction('reject')}>Từ chối</Button>
        <Button type="primary" leftIcon={<CheckOutlined />} className="w-full sm:w-auto" onClick={() => setAction('approve')}>Duyệt</Button>
      </>}
      {capabilities?.reverse && <Button danger leftIcon={<RollbackOutlined />} className="w-full sm:w-auto" onClick={() => setReverseOpen(true)}>Hoàn tác</Button>}
      {capabilities?.post && <Button type="primary" leftIcon={<CheckOutlined />} className="w-full sm:w-auto" loading={busy} onClick={() => setPostConfirmOpen(true)}>Nhập kho</Button>}
    </div>}
    {capabilities?.post && <Modal
      open={postConfirmOpen}
      title="Xác nhận nhập kho"
      okText={command.retry ? 'Thử lại' : 'Xác nhận nhập kho'}
      cancelText="Quay lại"
      confirmLoading={busy}
      closable={!busy && !command.retry}
      keyboard={!busy && !command.retry}
      maskClosable={false}
      cancelButtonProps={{ disabled: busy || command.retry }}
      onCancel={() => setPostConfirmOpen(false)}
      onOk={() => void run('post')}
    >
      <div className="space-y-3 py-2">
        <p className="text-(length:--font-size-md) text-text-main">
          Thao tác sẽ ghi sổ phiếu <strong className="font-mono">{receipt.documentNo}</strong> và cộng hàng vào tồn kho ngay.
        </p>
        <div className="rounded-md bg-bg-app border border-border-divider p-3 text-(length:--font-size-sm) text-text-secondary space-y-1 tabular-nums">
          <div>Kho nhập: <strong className="text-text-main">{header.warehouseName ?? header.warehouseId ?? '—'}</strong></div>
          <div>Số dòng hàng: <strong className="text-text-main">{receipt.lines?.length ?? 0}</strong></div>
        </div>
      </div>
    </Modal>}
    {reverseOpen && <OtherReceiptReverseModal receipt={receipt} onClose={() => setReverseOpen(false)} />}
    {action && <CancelDraftModal title={titles[action]} onClose={() => setAction(undefined)}
      submit={async (reason, operationKey) => {
        const input = { ...base(operationKey), reason };
        await (action === 'cancel' ? cancel(input) : decide({ ...input, decision: action === 'approve' ? 'APPROVE' : 'REJECT' })).unwrap();
        message.success('Đã lưu kết quả');
      }} />}
  </PageContainer>;
}
