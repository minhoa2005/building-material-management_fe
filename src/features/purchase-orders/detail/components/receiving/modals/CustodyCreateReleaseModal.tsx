import React, { useState, useRef } from 'react';
import { Modal, Input, Select, Alert, Button } from '@shared/ui';
import {
  useCustodyCreateReleaseMutation,
  type ReceivingDocument,
  type ReceivingDocumentLine,
} from '../../../../api/receivingApi';

interface CustodyCreateReleaseModalProps {
  open: boolean;
  onClose: () => void;
  custodyDoc: ReceivingDocument;
  decisionId: string;
  onSuccess: () => void;
}

export const CustodyCreateReleaseModal: React.FC<CustodyCreateReleaseModalProps> = ({
  open,
  onClose,
  custodyDoc,
  decisionId,
  onSuccess,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [qtyBase, setQtyBase] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [uncertain, setUncertain] = useState<boolean>(false);

  const pendingKey = useRef<string>(crypto.randomUUID());
  const [createRelease, { isLoading }] = useCustodyCreateReleaseMutation();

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

    if (!selectedItemId) {
      setErrorMsg('Vui lòng chọn dòng hàng giữ hộ cần xuất trả nhà cung cấp.');
      return;
    }

    const trimmedQty = qtyBase.trim();
    if (!trimmedQty || Number(trimmedQty) <= 0) {
      setErrorMsg('Vui lòng nhập số lượng xuất trả hợp lệ lớn hơn 0.');
      return;
    }

    try {
      await createRelease({
        custodyId: custodyDoc._id,
        body: {
          expectedVersion: custodyDoc.version,
          decisionId,
          operationKey: pendingKey.current,
          lines: [
            {
              custodyItemId: selectedItemId,
              qtyBase: trimmedQty,
            },
          ],
        },
      }).unwrap();

      setUncertain(false);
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
        setErrorMsg(errorData?.message || 'Không thể tạo phiếu xuất trả NCC.');
        setUncertain(false);
      } else {
        setUncertain(true);
        setErrorMsg('Lỗi mạng. Bấm "Thử lại thao tác" để giữ nguyên phiên gửi.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Lập phiếu xuất trả hàng NCC (Custody Release)"
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Thủ kho lập Phiếu xuất trả hàng NCC theo thỏa thuận (RETURN) đã được Kế toán chốt.
          Sau khi lập, phiếu xuất trả sẽ được xác nhận bàn giao để trừ đúng tồn kho giữ hộ (SUPPLIER).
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
              label: `${l.productNameSnapshot || l.details?.poLineId} (Tổng giữ: ${l.qtyBase})`,
            }))}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Số lượng xuất trả NCC <span className="text-rose-500">*</span>
          </label>
          <Input
            value={qtyBase}
            onChange={(e) => setQtyBase(e.target.value)}
            placeholder="VD: 20"
            className="font-mono tabular-nums"
            disabled={isLoading}
          />
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
          <Button onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button type="primary" danger htmlType="submit" loading={isLoading}>
            {uncertain ? 'Thử lại thao tác' : 'Tạo phiếu xuất trả'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
