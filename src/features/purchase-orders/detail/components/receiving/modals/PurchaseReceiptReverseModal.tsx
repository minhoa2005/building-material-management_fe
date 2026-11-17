import React, { useState } from 'react';
import { CloseOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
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
    if (!trimmedReason || trimmedReason.length > 2000) {
      setErrorMsg('Vui lòng nhập lý do hoàn tác (tối đa 2.000 ký tự).');
      return;
    }

    if (poVersion === undefined) {
      setErrorMsg('Chưa tải được thông tin đơn mua hàng. Vui lòng tải lại trang.');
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
        setErrorMsg(errorData?.message || 'Không thể hoàn tác phiếu nhập kho.');
      } else {
        setErrorMsg('Lỗi mạng khi hoàn tác phiếu nhập. Bấm "Thử lại" để tiếp tục.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Hoàn tác phiếu nhập: ${receipt.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {/* Preflight warning */}
        {preflightFailed && <Alert type="error" showIcon message="Không thể kiểm tra điều kiện hoàn tác." />}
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

        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Thao tác hoàn tác sẽ <strong className="text-rose-600">trừ lại toàn bộ số lượng tồn kho</strong> đã
          nhập từ phiếu này và khôi phục phần chưa nhận trên đơn mua hàng.
        </p>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-slate-700">
          <div>• Số phiếu nhập: <span className="font-mono font-semibold">{receipt.documentNo}</span></div>
          <div>• Số mặt hàng ảnh hưởng: <span className="font-semibold">{receipt.lines?.length ?? 0} dòng</span></div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Lý do hoàn tác <span className="text-rose-500">*</span>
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
          <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isReversing}>
            Hủy
          </Button>
          <Button
            type="primary"
            danger
            htmlType="submit"
            leftIcon={uncertain ? <ReloadOutlined /> : <RollbackOutlined />}
            loading={isReversing || isCheckingPreflight}
            disabled={!evidenceId || evidenceBusy || (!uncertain && (!isEligible || poVersion === undefined))}
          >
            {uncertain ? 'Thử lại' : 'Hoàn tác'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
