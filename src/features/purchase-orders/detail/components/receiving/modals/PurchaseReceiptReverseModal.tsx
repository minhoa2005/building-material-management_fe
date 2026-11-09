import React, { useState } from 'react';
import { useHasPermission, useRetryableCommand } from '@shared/hooks';
import { PurchaseEvidenceField } from './PurchaseEvidenceField';
import { Modal, Input, Alert, Button } from '@shared/ui';
import {
  useReversePurchaseReceiptMutation,
  useReversalPreflightQuery,
  type ReceivingDocument,
} from '../../../../api/receivingApi';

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
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const { run, uncertain } = useRetryableCommand();
  const [evidenceId, setEvidenceId] = useState<string>();
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const expectedVersion = Math.max(receipt.version, attachedVersion);
  const canAttach = useHasPermission('goods_receipt_inspection:update');

  const { data: preflightData, isFetching: isCheckingPreflight, isError: preflightFailed } = useReversalPreflightQuery(
    receipt._id,
    { skip: !open }
  );

  const [reverseReceipt, { isLoading: isReversing }] = useReversePurchaseReceiptMutation();

  const preflight = preflightData?.data;
  const isEligible = !isCheckingPreflight && !preflightFailed && preflight?.eligible === true && preflight.receiptVersion === expectedVersion;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!evidenceId || evidenceBusy || (!uncertain && !isEligible)) return;

    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length < 10) {
      setErrorMsg('Vui lòng nhập lý do đảo nhập kho chi tiết (tối thiểu 10 ký tự).');
      return;
    }

    if (poVersion === undefined) {
      setErrorMsg('Thiếu thông tin phiên bản đơn mua hàng (expectedPoVersion).');
      return;
    }

    try {
      await run('reverse', {
        receiptId: receipt._id,
        body: {
          expectedVersion,
          expectedPoVersion: poVersion,
          operationKey: crypto.randomUUID(),
          evidenceIds: [evidenceId],
          reason: trimmedReason,
        },
      }, request => reverseReceipt(request).unwrap());

      onReversed();
      onClose();
    } catch (err: unknown) {
      if (
        err &&
        typeof err === 'object' &&
        'status' in err &&
        typeof (err as { status: unknown }).status === 'number' &&
        (err as { status: number }).status < 500
      ) {
        const errorData = (err as { data?: { message?: string } }).data;
        setErrorMsg(errorData?.message || 'Không thể đảo phiếu nhập kho.');
      } else {
        setErrorMsg('Lỗi mạng trong quá trình đảo nhập. Bấm "Thử lại thao tác" để giữ nguyên phiên gửi.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Đảo phiếu nhập kho: ${receipt.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {/* Preflight warning */}
        {preflightFailed && <Alert type="error" showIcon message="Không thể xác minh điều kiện đảo nhập." />}
        {preflight?.eligible === false && (
          <Alert
            type="error"
            showIcon
            message="Chứng từ không đủ điều kiện đảo nhập"
            description={
              preflight.reason ||
              'Đã có giao dịch xuất phụ thuộc, hàng đã xếp kệ hoặc kho đang bị khóa kiểm kê.'
            }
          />
        )}

        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Thao tác đảo nhập sẽ <strong className="text-rose-600">thu hồi toàn bộ số dư tồn kho</strong> đã
          ghi nhận từ phiếu nhập này về trạng thái trước khi nhập, và tự động khôi phục hạn mức của đơn mua hàng (PO).
        </p>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-slate-700">
          <div>• Phiên bản phiếu nhập: <span className="font-mono font-semibold">{receipt.version}</span></div>
          <div>• Phiên bản PO: <span className="font-mono font-semibold">{poVersion ?? '—'}</span></div>
          <div>• Số dòng mặt hàng ảnh hưởng: <span className="font-semibold">{receipt.lines?.length ?? 0} dòng</span></div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Lý do đảo nhập kho <span className="text-rose-500">*</span>
          </label>
          <Input.TextArea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="Nhập lý do chi tiết (VD: Nhập nhầm kho, sai lô gạch thực tế giao...)"
            rows={3}
            maxLength={2000}
            disabled={isReversing || !isEligible}
          />
        </div>

        {open && <PurchaseEvidenceField documentId={receipt._id} version={expectedVersion}
          value={evidenceId} canAttach={canAttach && isEligible} disabled={isReversing || uncertain}
          onChange={setEvidenceId} onBusy={setEvidenceBusy} onAttached={(id, version) => {
            setEvidenceId(id);
            setAttachedVersion(version);
          }} />}

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
          <Button onClick={onClose} disabled={isReversing}>
            Hủy
          </Button>
          <Button
            type="primary"
            danger
            htmlType="submit"
            loading={isReversing || isCheckingPreflight}
            disabled={!evidenceId || evidenceBusy || (!uncertain && (!isEligible || poVersion === undefined))}
          >
            {uncertain ? 'Thử lại thao tác' : 'Xác nhận đảo nhập'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
