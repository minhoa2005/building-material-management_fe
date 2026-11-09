import React, { useState } from 'react';
import { useRetryableCommand } from '@shared/hooks';
import { PurchaseEvidenceField } from './PurchaseEvidenceField';
import { Modal, Input, Select, Alert, Button, Radio } from '@shared/ui';
import {
  useCustodyDecideMutation,
  type ReceivingDocument,
  type ReceivingDocumentLine,
} from '../../../../api/receivingApi';

interface CustodyDecisionModalProps {
  open: boolean;
  onClose: () => void;
  custodyDoc: ReceivingDocument;
  onSuccess: () => void;
}

export const CustodyDecisionModal: React.FC<CustodyDecisionModalProps> = ({
  open,
  onClose,
  custodyDoc,
  onSuccess,
}) => {
  const [decision, setDecision] = useState<'ACCEPT' | 'RETURN'>('ACCEPT');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [qtyBase, setQtyBase] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const { run, uncertain } = useRetryableCommand();
  const [evidenceId, setEvidenceId] = useState<string>();
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const expectedVersion = Math.max(custodyDoc.version, attachedVersion);
  const [decide, { isLoading }] = useCustodyDecideMutation();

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
      setErrorMsg('Vui lòng chọn dòng hàng giữ hộ cần chốt phương án xử lý.');
      return;
    }

    const trimmedQty = qtyBase.trim();
    if (!trimmedQty || Number(trimmedQty) <= 0) {
      setErrorMsg('Vui lòng nhập số lượng xử lý hợp lệ lớn hơn 0.');
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setErrorMsg('Vui lòng nhập nội dung thỏa thuận hoặc căn cứ xử lý.');
      return;
    }

    try {
      await run('decide', {
        custodyId: custodyDoc._id,
        body: {
          expectedVersion,
          operationKey: crypto.randomUUID(),
          evidenceIds: [evidenceId],
          decision,
          reason: trimmedReason,
          lines: [
            {
              custodyItemId: selectedItemId,
              qtyBase: trimmedQty,
            },
          ],
        },
      }, request => decide(request).unwrap());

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
        setErrorMsg(errorData?.message || 'Không thể ghi nhận quyết định xử lý.');
      } else {
        setErrorMsg('Lỗi mạng. Bấm "Thử lại thao tác" để giữ nguyên phiên gửi.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Quyết định xử lý hàng giữ hộ: ${custodyDoc.documentNo}`}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Kế toán ghi nhận quyết định thỏa thuận với Nhà cung cấp về phương án xử lý hàng giữ hộ.
          Quyết định này là căn cứ để Thủ kho thực hiện nhận sở hữu hoặc trả hàng.
        </p>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-2">
            Phương án xử lý <span className="text-rose-500">*</span>
          </label>
          <Radio.Group
            value={decision}
            onChange={(e) => setDecision(e.target.value as 'ACCEPT' | 'RETURN')}
            className="flex gap-4"
          >
            <Radio value="ACCEPT">
              <span className="font-semibold text-emerald-700">Đồng ý nhận mua (ACCEPT)</span>
              <span className="block text-xs text-slate-500">Chuyển thành hàng sở hữu của cửa hàng</span>
            </Radio>
            <Radio value="RETURN">
              <span className="font-semibold text-rose-700">Xuất trả NCC (RETURN)</span>
              <span className="block text-xs text-slate-500">Lập phiếu trả hàng giảm tồn NCC</span>
            </Radio>
          </Radio.Group>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Chọn mặt hàng xử lý <span className="text-rose-500">*</span>
          </label>
          <Select
            value={selectedItemId}
            onChange={handleItemChange}
            placeholder="-- Chọn dòng hàng giữ hộ --"
            options={custodyLines.map((l: ReceivingDocumentLine) => ({
              value: l._id,
              label: `${l.productNameSnapshot || l.details?.poLineId} (Tổng giữ: ${l.qtyBase})`,
            }))}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Số lượng phê duyệt xử lý <span className="text-rose-500">*</span>
          </label>
          <Input
            value={qtyBase}
            onChange={(e) => setQtyBase(e.target.value)}
            placeholder="VD: 30"
            className="font-mono tabular-nums"
            disabled={isLoading}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Nội dung thỏa thuận & Căn cứ xử lý <span className="text-rose-500">*</span>
          </label>
          <Input.TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập chi tiết thỏa thuận với NCC (VD: NCC đồng ý giảm giá lô gạch bị mẻ góc, hoặc thu hồi lại đợt tới...)"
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
            {uncertain ? 'Thử lại thao tác' : 'Lưu quyết định thỏa thuận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
