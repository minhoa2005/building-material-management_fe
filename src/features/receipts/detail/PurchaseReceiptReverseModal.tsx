import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import React, { useId, useState } from 'react';
import { CloseOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { useHasPermission, useRetryableCommand } from '@shared/hooks';
import { MAX_EVIDENCE_FILES, PurchaseEvidenceField } from '@features/receiving/components/PurchaseEvidenceField';
import { Modal, Input, Alert, Button, message } from '@shared/ui';
import {
  useReversePurchaseReceiptMutation,
  useReversalPreflightQuery,
} from '@features/receiving/api/receivingApi';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';

interface PurchaseReceiptReverseModalProps {
  open: boolean;
  onClose: () => void;
  receipt: ReceivingDocument;
  poVersion?: number;
  onReversed: () => void;
}

export const PurchaseReceiptReverseModal: React.FC<PurchaseReceiptReverseModalProps> = ({
  open,
  onClose,
  receipt,
  poVersion,
  onReversed,
}) => {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [validated, setValidated] = useState(false);
  const { run, uncertain } = useRetryableCommand();
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const expectedVersion = Math.max(receipt.version, attachedVersion);
  const canAttach = useHasPermission('goods_receipt_inspection:update');

  const { data: preflightData, isFetching: isCheckingPreflight, isError: preflightFailed, refetch } = useReversalPreflightQuery(
    receipt._id,
    { skip: !open }
  );

  const [reverseReceipt, { isLoading: isReversing }] = useReversePurchaseReceiptMutation();

  const preflight = preflightData?.data;
  const isEligible = !isCheckingPreflight && !preflightFailed && preflight?.eligible === true && preflight.receiptVersion === expectedVersion;

  const reasonError = !reason.trim() || reason.trim().length > 2000 ? 'Vui lòng nhập lý do hoàn tác (tối đa 2.000 ký tự).' : undefined;
  const locked = isReversing || uncertain || evidenceBusy;
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReversing || evidenceBusy || (!uncertain && (!isEligible || poVersion === undefined))) return;
    if (!uncertain) {
      setValidated(true);
      if (reasonError) { focusFirstFieldError(); return; }
    }

    try {
      await run('reverse', () => ({
        receiptId: receipt._id,
        body: {
          expectedVersion,
          expectedPoVersion: poVersion!,
          operationKey: crypto.randomUUID(),
          ...(evidenceIds.length > 0 ? { evidenceIds } : {}),
          reason: reason.trim(),
        },
      }), request => reverseReceipt(request).unwrap());

      onReversed();
      onClose();
    } catch (err: unknown) {
      if ((err as { status?: number })?.status === 409) void refetch();
      if (err instanceof Error) message.error(err.message);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={() => { if (!locked) onClose(); }}
      closable={!locked} keyboard={!locked} maskClosable={false}
      title={`Hoàn tác phiếu nhập: ${receipt.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {/* Preflight warning */}
        {preflightFailed && <Alert type="error" showIcon message="Không thể kiểm tra điều kiện hoàn tác."
          action={<Button onClick={() => void refetch()}>Thử lại kiểm tra</Button>} />}
        {preflight?.eligible === false && (
          <Alert
            type="error"
            showIcon
            message="Phiếu nhập này chưa thể hoàn tác"
            description={
              preflight.reason ||
              'Đã có giao dịch xuất hàng liên quan, hàng đã xếp kệ hoặc kho đang kiểm kê.'
            }
          />
        )}

        {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả hoàn tác. Hãy thử lại cùng lệnh." />}
        {!uncertain && poVersion === undefined && <Alert type="warning" message="Chưa tải được đơn mua. Tải lại chi tiết để tiếp tục." />}

        <p className="text-(length:--font-size-md) text-text-secondary">
          Thao tác hoàn tác sẽ <strong className="text-status-danger">trừ lại toàn bộ số lượng tồn kho</strong> đã
          nhập từ phiếu này và khôi phục phần chưa nhận trên đơn mua hàng. Nếu đơn mua đã đóng, đơn vẫn giữ trạng thái đã đóng; Kế toán mở lại đơn để nhận tiếp.
        </p>

        <div className="rounded-md border border-border-divider bg-bg-app p-3 text-(length:--font-size-sm) space-y-1 text-text-main">
          <div>Số phiếu nhập: <span className="font-mono font-semibold">{receipt.documentNo}</span></div>
          <div>Số mặt hàng ảnh hưởng: <span className="font-semibold tabular-nums">{receipt.lines?.length ?? 0} dòng</span></div>
        </div>

        <div>
          <label htmlFor={reasonId} className="block text-(length:--font-size-sm) font-semibold text-text-secondary mb-1">
            Lý do hoàn tác <span className="text-status-danger">*</span>
          </label>
          <FieldError error={validated ? reasonError : undefined}>{(aria) => <Input.TextArea
            {...aria} status={aria["aria-invalid"] ? "error" : undefined} id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập lý do chi tiết (VD: Nhập nhầm kho, sai lô gạch thực tế giao...)"
            rows={3}
            maxLength={2000}
            disabled={locked || !isEligible}
          />}</FieldError>
        </div>

        {open && <PurchaseEvidenceField documentId={receipt._id} version={expectedVersion}
          label="Tệp đính kèm (tùy chọn)"
          value={evidenceIds} canAttach={canAttach && isEligible} disabled={isReversing || uncertain}
          onChange={setEvidenceIds} onBusy={setEvidenceBusy} onAttached={(id, version) => {
            setEvidenceIds(prev => (prev.includes(id) || prev.length >= MAX_EVIDENCE_FILES ? prev : [...prev, id]));
            setAttachedVersion(version);
          }} />}

        <div className="flex flex-col-reverse gap-2 pt-4 border-t border-border-divider sm:flex-row sm:justify-end">
          <Button leftIcon={<CloseOutlined />} className="w-full sm:w-auto" onClick={onClose} disabled={locked}>
            Hủy
          </Button>
          <Button
            type="primary"
            danger
            htmlType="submit"
            leftIcon={uncertain ? <ReloadOutlined /> : <RollbackOutlined />}
            className="w-full sm:w-auto"
            loading={isReversing || isCheckingPreflight}
            disabled={evidenceBusy || (!uncertain && (!isEligible || poVersion === undefined))}
          >
            {uncertain ? 'Thử lại' : 'Hoàn tác'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
