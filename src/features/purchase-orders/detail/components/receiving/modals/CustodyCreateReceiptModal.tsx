import React, { useState, useRef } from 'react';
import { Modal, Input, Select, Alert, Button } from '@shared/ui';
import {
  useCustodyCreatePurchaseReceiptMutation,
  type ReceivingDocument,
  type ReceivingDocumentLine,
  type ReceivingContext,
} from '../../../../api/receivingApi';

interface CustodyCreateReceiptModalProps {
  open: boolean;
  onClose: () => void;
  custodyDoc: ReceivingDocument;
  decisionId: string;
  poVersion?: number;
  context?: ReceivingContext;
  onSuccess: () => void;
}

export const CustodyCreateReceiptModal: React.FC<CustodyCreateReceiptModalProps> = ({
  open,
  onClose,
  custodyDoc,
  decisionId,
  poVersion,
  context,
  onSuccess,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [qtyBase, setQtyBase] = useState<string>('');
  const [destinationLocationId, setDestinationLocationId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [uncertain, setUncertain] = useState<boolean>(false);

  const pendingKey = useRef<string>(crypto.randomUUID());
  const [createReceipt, { isLoading }] = useCustodyCreatePurchaseReceiptMutation();

  const custodyLines = custodyDoc.lines ?? [];
  const receivingLocations = (context?.locations ?? []).filter(
    (l) => l.kind === 'RECEIVING' || l.kind === 'STAGE'
  );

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
      setErrorMsg('Vui lòng chọn dòng hàng giữ hộ cần nhập kho sở hữu.');
      return;
    }

    const trimmedQty = qtyBase.trim();
    if (!trimmedQty || Number(trimmedQty) <= 0) {
      setErrorMsg('Vui lòng nhập số lượng nhập kho hợp lệ lớn hơn 0.');
      return;
    }

    if (!destinationLocationId) {
      setErrorMsg('Vui lòng chọn vị trí tiếp nhận trong kho (RECEIVING).');
      return;
    }

    if (poVersion === undefined) {
      setErrorMsg('Thiếu phiên bản đơn mua hàng (expectedPoVersion).');
      return;
    }

    try {
      await createReceipt({
        custodyId: custodyDoc._id,
        body: {
          expectedVersion: custodyDoc.version,
          expectedPoVersion: poVersion,
          decisionId,
          operationKey: pendingKey.current,
          lines: [
            {
              custodyItemId: selectedItemId,
              qtyBase: trimmedQty,
              destinationLocationId,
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
        setErrorMsg(errorData?.message || 'Không thể tạo phiếu nhập kho từ hàng giữ hộ.');
        setUncertain(false);
      } else {
        setUncertain(true);
        setErrorMsg('Lỗi mạng. Bấm "Thử lại thao tác" để giữ nguyên yêu cầu.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Nhận mua sở hữu từ hàng giữ hộ NCC"
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {errorMsg && <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />}

        <p className="text-sm text-slate-600">
          Thủ kho lập Phiếu nhập kho (DRAFT) để chuyển số lượng hàng giữ hộ đã được Kế toán chấp thuận
          thành hàng tồn kho sở hữu chính thức của cửa hàng.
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
              label: `${l.productNameSnapshot || l.details?.poLineId} (Khả dụng: ${l.qtyBase})`,
            }))}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Số lượng nhập sở hữu <span className="text-rose-500">*</span>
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
            Vị trí lưu kho tiếp nhận (RECEIVING) <span className="text-rose-500">*</span>
          </label>
          <Select
            value={destinationLocationId}
            onChange={setDestinationLocationId}
            placeholder="-- Chọn vị trí nhận hàng --"
            options={
              receivingLocations.length > 0
                ? receivingLocations.map((loc) => ({
                    value: loc._id,
                    label: `${loc.code} · ${loc.name || 'Khu vực nhận hàng'}`,
                  }))
                : (context?.locations ?? []).map((loc) => ({
                    value: loc._id,
                    label: `${loc.code} · ${loc.name || loc.kind}`,
                  }))
            }
          />
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
          <Button onClick={onClose} disabled={isLoading}>
            Hủy
          </Button>
          <Button type="primary" htmlType="submit" loading={isLoading}>
            {uncertain ? 'Thử lại thao tác' : 'Tạo phiếu nhập nháp'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
