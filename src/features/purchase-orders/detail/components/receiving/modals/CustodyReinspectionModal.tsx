import React, { useState } from 'react';
import { useRetryableCommand } from '@shared/hooks';
import { PurchaseEvidenceField } from './PurchaseEvidenceField';
import { Modal, Input, Select, Alert, Button } from '@shared/ui';
import {
  useCustodyReinspectMutation,
  type ReceivingDocument,
  type ReceivingDocumentLine,
} from '../../../../api/receivingApi';

interface CustodyReinspectionModalProps {
  open: boolean;
  onClose: () => void;
  custodyDoc: ReceivingDocument;
  onSuccess: () => void;
}

export const CustodyReinspectionModal: React.FC<CustodyReinspectionModalProps> = ({
  open,
  onClose,
  custodyDoc,
  onSuccess,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [qtyBase, setQtyBase] = useState<string>('');
  const [qualityCode, setQualityCode] = useState<'GOOD' | 'DAMAGED'>('GOOD');
  const [reason, setReason] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const { run, uncertain } = useRetryableCommand();
  const [evidenceId, setEvidenceId] = useState<string>();
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const expectedVersion = Math.max(custodyDoc.version, attachedVersion);
  const [reinspect, { isLoading }] = useCustodyReinspectMutation();

  const custodyLines = custodyDoc.lines ?? [];

  const handleItemChange = (itemId: string) => {
    setSelectedItemId(itemId);
    const item = custodyLines.find((l) => l._id === itemId);
    if (item) {
      setQtyBase(item.qtyBase || item.enteredQty || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!evidenceId || evidenceBusy) return;

    if (!selectedItemId) {
      setErrorMsg('Vui lòng chọn dòng hàng giữ hộ cần kiểm tra lại.');
      return;
    }

    const trimmedQty = qtyBase.trim();
    if (!trimmedQty || Number(trimmedQty) <= 0) {
      setErrorMsg('Vui lòng nhập số lượng kiểm định hợp lệ lớn hơn 0.');
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setErrorMsg('Vui lòng nhập lý do và căn cứ kiểm định lại.');
      return;
    }

    try {
      await run('reinspect', {
        custodyId: custodyDoc._id,
        body: {
          expectedVersion,
          operationKey: crypto.randomUUID(),
          evidenceIds: [evidenceId],
          reason: trimmedReason,
          lines: [
            {
              custodyItemId: selectedItemId,
              qtyBase: trimmedQty,
              qualityCode,
            },
          ],
        },
      }, request => reinspect(request).unwrap());

      onSuccess();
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
        setErrorMsg(errorData?.message || 'Không thể lập biên bản kiểm định lại.');
      } else {
        setErrorMsg('Lỗi mạng. Bấm "Thử lại thao tác" để giữ nguyên yêu cầu.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Kiểm tra lại hàng giữ hộ: ${custodyDoc.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Thủ kho thực hiện đánh giá lại chất lượng thực tế của lô hàng đang lưu giữ hộ NCC để làm
          căn cứ thỏa thuận phương án xử lý với Kế toán.
        </p>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Chọn mặt hàng giữ hộ <span className="text-rose-500">*</span>
          </label>
          <Select
            value={selectedItemId}
            onChange={handleItemChange}
            placeholder="-- Chọn dòng hàng --"
            options={custodyLines.map((l: ReceivingDocumentLine) => ({
              value: l._id,
              label: `${l.productNameSnapshot || l.details?.poLineId} (SL: ${l.qtyBase} · ${l.details?.qualityCode})`,
            }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Số lượng kiểm tra <span className="text-rose-500">*</span>
            </label>
            <Input
              value={qtyBase}
              onChange={(e) => setQtyBase(e.target.value)}
              placeholder="VD: 50"
              className="font-mono tabular-nums"
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Kết quả đánh giá <span className="text-rose-500">*</span>
            </label>
            <Select
              value={qualityCode}
              onChange={(v) => setQualityCode(v as 'GOOD' | 'DAMAGED')}
              options={[
                { value: 'GOOD', label: 'Đạt chuẩn (GOOD)' },
                { value: 'DAMAGED', label: 'Hư hỏng / Lỗi (DAMAGED)' },
              ]}
              disabled={isLoading}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Lý do & Căn cứ kiểm tra <span className="text-rose-500">*</span>
          </label>
          <Input.TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ghi rõ tình trạng bao bì, viên nứt vỡ hoặc đã phân loại lại..."
            rows={3}
            maxLength={2000}
            disabled={isLoading}
          />
        </div>

        {open && <PurchaseEvidenceField documentId={custodyDoc._id} version={expectedVersion}
          value={evidenceId} canAttach={true} disabled={isLoading || uncertain}
          onChange={setEvidenceId} onBusy={setEvidenceBusy} onAttached={(id, version) => {
            setEvidenceId(id);
            setAttachedVersion(version);
          }} />}

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
          <Button onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button type="primary" htmlType="submit" loading={isLoading} disabled={!evidenceId || evidenceBusy}>
            {uncertain ? 'Thử lại thao tác' : 'Lưu kết quả kiểm lại'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
