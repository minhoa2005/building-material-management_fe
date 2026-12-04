import { useId, useState } from 'react';
import { CloseOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { message } from '@shared/ui';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { ReceiptEvidence } from '../components/ReceiptEvidence';
import { useOtherReversalPreflightQuery, useReverseOtherReceiptMutation } from '../api/receiptsApi';
import type { GenericReceiptDocument } from '@shared/types/receipts/receipt.types';

type Props = { receipt: GenericReceiptDocument; onClose: () => void };

export function OtherReceiptReverseModal({ receipt, onClose }: Props) {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [uploadedEvidenceId, setUploadedEvidenceId] = useState<string>();
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [validated, setValidated] = useState(false);
  const [reverse, state] = useReverseOtherReceiptMutation();
  const command = useCommandAttempt<Parameters<typeof reverse>[0]>();
  const preflight = useOtherReversalPreflightQuery(receipt._id, { refetchOnMountOrArgChange: true });
  const eligible = !preflight.isFetching && !preflight.isError && preflight.data?.data.eligible === true
    && preflight.data.data.receiptVersion === receipt.version;
  const evidenceId = uploadedEvidenceId ?? receipt.evidenceIds?.[0];
  const locked = state.isLoading || evidenceBusy || command.retry;

  const reasonError = !reason.trim() ? 'Nhập lý do hoàn tác.'
    : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;
  const evidenceError = !evidenceId ? 'Chọn ít nhất một bằng chứng.' : undefined;
  const submit = async () => {
    if (state.isLoading || evidenceBusy || (!command.retry && !eligible)) return;
    if (!command.retry) {
      setValidated(true);
      if (reasonError || evidenceError) { focusFirstFieldError(); return; }
    }
    try {
      await command.run(() => ({ id: receipt._id, expectedVersion: receipt.version,
        operationKey: crypto.randomUUID(), reason: reason.trim(), evidenceIds: [evidenceId!],
      }), input => reverse(input).unwrap());
      onClose();
    } catch (failure) {
      if (failure instanceof Error) message.error(failure.message);
      if ((failure as { status?: number })?.status === 409) void preflight.refetch();
    }
  };

  return <Modal open onCancel={() => { if (!locked) onClose(); }} closable={!locked}
    keyboard={!locked} mask={{ closable: !locked }} title={`Hoàn tác phiếu nhập khác: ${receipt.documentNo}`} footer={null}>
    <div className="space-y-4 pt-2">
      {preflight.isError && <Alert type="error" showIcon message="Không thể kiểm tra điều kiện hoàn tác."
        action={<Button onClick={() => void preflight.refetch()}>Thử lại kiểm tra</Button>} />}
      {preflight.data?.data.eligible === false && <Alert type="warning" showIcon
        message="Phiếu chưa thể hoàn tác" description={preflight.data.data.reason} />}
      {command.retry && <Alert type='warning' showIcon message='Chưa xác định kết quả hoàn tác. Hãy thử lại cùng lệnh.' />}
      <p className="text-sm text-text-secondary">Hoàn tác trừ lại toàn bộ lượng tồn đã ghi từ phiếu và giữ lịch sử nhập kho.</p>
      <div className="space-y-2">
        <label htmlFor={reasonId}>Lý do hoàn tác <span aria-hidden="true">*</span></label>
        <FieldError error={validated ? reasonError : undefined}>{(aria) => <Input.TextArea {...aria} status={aria["aria-invalid"] ? "error" : undefined} id={reasonId} aria-required value={reason} maxLength={2000} rows={3}
          disabled={locked || !eligible} onChange={event => setReason(event.target.value)} />}</FieldError>
      </div>
      <ReceiptEvidence id={receipt._id} requiredError={validated ? evidenceError : undefined} disabled={locked || !eligible}
        onBusy={setEvidenceBusy} onUploaded={setUploadedEvidenceId} />
      <p className="text-sm text-text-secondary">{evidenceId ? 'Đã có bằng chứng kèm phiếu.' : 'Cần đính kèm bằng chứng.'}</p>
      <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-4 sm:flex-row sm:justify-end">
        <Button autoFocus leftIcon={<CloseOutlined />} onClick={onClose} disabled={locked}>Hủy</Button>
        <Button type="primary" danger leftIcon={command.retry ? <ReloadOutlined /> : <RollbackOutlined />}
          loading={state.isLoading || preflight.isFetching} disabled={state.isLoading || evidenceBusy || (!command.retry && !eligible)}
          onClick={() => void submit()}>{command.retry ? 'Thử lại' : 'Hoàn tác'}</Button>
      </div>
    </div>
  </Modal>;
}
