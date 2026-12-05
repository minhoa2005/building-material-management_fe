import React, { useId, useState } from 'react';
import { CloseOutlined, ReloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useHasPermission, useRetryableCommand } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';
import { MAX_EVIDENCE_FILES, PurchaseEvidenceField } from '@features/receiving/components/PurchaseEvidenceField';
import {
  useGetCustodyReversalPreflightQuery,
  useReverseCustodyReceiptMutation,
} from '../api/custodyApi';

interface CustodyReverseModalProps {
  open: boolean;
  onClose: () => void;
  custody: ReceivingDocument;
  onReversed: () => void;
}

export const CustodyReverseModal: React.FC<CustodyReverseModalProps> = ({
  open,
  onClose,
  custody,
  onReversed,
}) => {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const { run, uncertain } = useRetryableCommand();
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const expectedVersion = Math.max(custody.version, attachedVersion);
  const hasInspectionUpdate = useHasPermission('goods_receipt_inspection:update');
  const hasCustodyDecide = useHasPermission('purchase_custody:decide');
  const canAttach = hasInspectionUpdate || hasCustodyDecide;

  const {
    data: preflightData,
    isFetching: isCheckingPreflight,
    isError: preflightFailed,
    refetch: refetchPreflight,
  } = useGetCustodyReversalPreflightQuery(custody._id, { skip: !open });

  const [reverseCustody, { isLoading: isReversing }] = useReverseCustodyReceiptMutation();

  const preflight = preflightData?.data;
  const isEligible =
    !isCheckingPreflight &&
    !preflightFailed &&
    preflight?.eligible === true &&
    preflight.receiptVersion === expectedVersion;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (evidenceBusy || (!uncertain && !isEligible)) return;

    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length > 2000) {
      setErrorMsg('Vui lòng nhập lý do đảo phiếu (tối đa 2.000 ký tự).');
      return;
    }

    try {
      await run(
        'reverse-custody',
        {
          id: custody._id,
          body: {
            expectedVersion,
            operationKey: crypto.randomUUID(),
            reason: trimmedReason,
            ...(evidenceIds.length > 0 ? { evidenceIds } : {}),
          },
        },
        (request) => reverseCustody(request).unwrap(),
      );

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
        setErrorMsg(commandError(err, 'Không thể đảo phiếu tạm giữ.'));
      } else {
        setErrorMsg('Lỗi mạng khi đảo phiếu tạm giữ. Bấm "Thử lại" để tiếp tục.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      closable={!isReversing && !uncertain}
      maskClosable={false}
      keyboard={!isReversing && !uncertain}
      title={`Đảo phiếu tạm giữ: ${custody.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {preflightFailed && (
          <Alert
            type="error"
            showIcon
            message="Không thể kiểm tra điều kiện đảo phiếu tạm giữ."
            action={
              <Button size="small" icon={<ReloadOutlined />} onClick={() => void refetchPreflight()}>
                Thử lại
              </Button>
            }
          />
        )}
        {preflight?.eligible === false && (
          <Alert
            type="error"
            showIcon
            message="Phiếu tạm giữ này chưa thể đảo"
            description={
              preflight.reason ||
              'Hàng giữ hộ đã phát sinh chứng từ phụ thuộc hoặc đã bị chuyển vị trí.'
            }
          />
        )}

        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-(length:--font-size-md) text-text-secondary">
          Thao tác đảo phiếu sẽ <strong className="text-status-danger">gỡ toàn bộ số lượng hàng giữ hộ</strong>{' '}
          đã ghi nhận khỏi sổ kho và vô hiệu các quyết định xử lý chưa lập chứng từ.
        </p>

        <div className="rounded-md border border-border-divider bg-bg-app p-3 text-(length:--font-size-sm) space-y-1 text-text-main">
          <div>
            Số phiếu tạm giữ: <span className="font-mono font-semibold">{custody.documentNo}</span>
          </div>
          <div>
            Số dòng ảnh hưởng: <span className="font-semibold tabular-nums">{custody.lines?.length ?? 0} dòng</span>
          </div>
        </div>

        <div>
          <label htmlFor={reasonId} className="block text-(length:--font-size-sm) font-semibold text-text-secondary mb-1">
            Lý do đảo phiếu <span className="text-status-danger">*</span>
          </label>
          <Input.TextArea
            id={reasonId}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="Nhập lý do chi tiết (VD: Kiểm nhầm số lượng, cần sửa lại kết quả kiểm...)"
            rows={3}
            maxLength={2000}
            disabled={isReversing || uncertain || !isEligible}
          />
        </div>

        {open && (
          <PurchaseEvidenceField
            documentId={custody._id}
            version={expectedVersion}
            label="Tệp đính kèm (tùy chọn)"
            value={evidenceIds}
            canAttach={canAttach && isEligible}
            disabled={isReversing || uncertain}
            onChange={setEvidenceIds}
            onBusy={setEvidenceBusy}
            onAttached={(id, version) => {
              setEvidenceIds((prev) => (prev.includes(id) || prev.length >= MAX_EVIDENCE_FILES ? prev : [...prev, id]));
              setAttachedVersion(version);
            }}
          />
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-border-divider">
          <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isReversing || uncertain} className="w-full sm:w-auto">
            Đóng
          </Button>
          <Button
            type="primary"
            danger
            htmlType="submit"
            leftIcon={uncertain ? <ReloadOutlined /> : <RollbackOutlined />}
            loading={isReversing || isCheckingPreflight}
            disabled={evidenceBusy || (!uncertain && !isEligible)}
            className="w-full sm:w-auto"
          >
            {uncertain ? 'Thử lại' : 'Đảo phiếu'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
