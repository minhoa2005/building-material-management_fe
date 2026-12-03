import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeftOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useClosePurchaseOrderRemainderMutation,
} from '../../api/purchaseOrdersApi';
import type {
  ClosePurchaseOrderRemainderInput,
  PurchaseOrderDetail,
} from '@shared/types/purchase-orders/purchase-order.types';
import { parsePurchaseDecimal } from '../../components/purchaseOrderLineUtils';
import { MAX_EVIDENCE_FILES, PurchaseEvidenceField } from '@features/receiving/components/PurchaseEvidenceField';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { commandResultUncertain } from './purchaseOrderCommandErrors';

export interface ClosePurchaseOrderRemainderModalProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
}

/** Remainder the server lets us close: outstanding minus quantity already on draft receipts. */
function closableQuantity(line: PurchaseOrderDetail['lines'][number]) {
  return ExactDecimal.max(0, exactOrZero(line.outstandingQtyBase).minus(exactOrZero(line.openDraftCommitmentQtyBase)));
}

export function ClosePurchaseOrderRemainderModal({ order, onClose }: ClosePurchaseOrderRemainderModalProps) {
  const [close, { isLoading }] = useClosePurchaseOrderRemainderMutation();
  const lines = useMemo(
    () => order.lines.map(line => ({ line, closable: closableQuantity(line) })).filter(row => row.closable.gt(0)),
    [order.lines],
  );
  const [quantities, setQuantities] = useState<Record<string, string>>(
    () => Object.fromEntries(lines.map(({ line, closable }) => [line.lineId, closable.toFixed()])),
  );
  const [reason, setReason] = useState('');
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  // Attaching evidence advances the PO version.
  const [version, setVersion] = useState(order.version);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<ClosePurchaseOrderRemainderInput | null>(null);

  const lineError = (lineId: string, closable: ReturnType<typeof closableQuantity>) => {
    const value = quantities[lineId]?.trim() ?? '';
    if (!value) return undefined;
    const scaled = parsePurchaseDecimal(value);
    if (!scaled) return 'Nhập số từ 0 trở lên, tối đa 6 chữ số thập phân';
    if (scaled.gt(closable)) return `Tối đa ${closable.toFixed()}`;
    return undefined;
  };

  const hasSelection = lines.some(({ line }) => parsePurchaseDecimal(quantities[line.lineId] ?? '')?.gt(0));
  const selectionError = !hasSelection ? 'Nhập lượng chốt thiếu cho ít nhất một dòng.' : undefined;
  const reasonError = !reason.trim() ? 'Vui lòng nhập lý do chốt thiếu.'
    : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;

  const submit = async () => {
    if (isLoading || evidenceBusy) return;
    let payload = pending.current;
    if (!payload) {
      setSubmitted(true);
      if (order.hasDraftInspection || selectionError || reasonError ||
        lines.some(({ line, closable }) => lineError(line.lineId, closable))) {
        focusFirstFieldError();
        return;
      }
      const selected = lines
        .map(({ line }) => ({ poLineId: line.lineId, qtyBase: quantities[line.lineId]?.trim() ?? '' }))
        .filter(row => parsePurchaseDecimal(row.qtyBase)?.gt(0));
      payload = {
        id: order.id, expectedVersion: version, operationKey: crypto.randomUUID(), reason: reason.trim(),
        ...(evidenceIds.length > 0 && { evidenceIds }), lines: selected,
      };
    }
    pending.current = payload;
    try {
      await close(payload).unwrap();
      pending.current = null;
      message.success('Đã chốt thiếu phần chưa nhận của đơn mua.');
      onClose();
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      if (failure instanceof Error) message.error(failure.message);
    }
  };

  const locked = isLoading || uncertain || evidenceBusy;
  const blocked = order.hasDraftInspection === true;
  return (
    <Dialog
      open
      title={`Chốt thiếu ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button variant="danger" leftIcon={uncertain ? <ReloadOutlined /> : <StopOutlined />} loading={isLoading} disabled={!uncertain && (!lines.length || evidenceBusy || blocked)} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Chốt thiếu'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4">
        <Alert
          type="warning"
          showIcon
          message="Phần chốt thiếu bị hủy vĩnh viễn và không đặt lại được từ đề nghị nhập hàng này. Hàng đã nhận và phiếu nhập nháp không bị ảnh hưởng."
        />
        {blocked && (
          <Alert type="error" showIcon message="Đơn mua còn phiếu kiểm nhận nháp. Xác nhận hoặc hủy phiếu kiểm trước khi chốt thiếu." />
        )}
        {!lines.length && <Alert type="info" showIcon message="Không còn lượng chưa nhận nào có thể chốt thiếu." />}
        <div className="space-y-3">
          {lines.map(({ line, closable }) => {
            const unit = line.baseUom?.code ?? '';
            // Plain decimals (no vi-VN grouping), the same format the quantity box accepts and its error shows.
            const unitText = unit || '(thiếu ĐVT)';
            const fieldError = submitted || quantities[line.lineId] ? lineError(line.lineId, closable) : undefined;
            return (
              <div key={line.lineId} className="grid grid-cols-1 gap-2 rounded-md border border-border-divider p-3 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-7">
                  <div className="text-sm font-medium text-text-main">{line.product.name ?? line.product.sku ?? line.lineId}</div>
                  <div className="text-sm text-text-secondary tabular-nums">
                    Đặt {line.orderedQtyBase} {unitText}, Đã nhận {line.receivedQtyBase ?? '0'} {unitText}, Có thể chốt {closable.toFixed()} {unitText}
                  </div>
                </div>
                <div className="sm:col-span-5">
                  <FieldError error={fieldError}>{(aria) => <Input
                    {...aria}
                    status={fieldError ? "error" : undefined}
                    inputMode="decimal"
                    aria-label={`Lượng chốt thiếu ${line.product.name ?? line.lineId}`}
                    value={quantities[line.lineId] ?? ''}
                    disabled={locked}
                    suffix={unit}
                    onChange={(event) => setQuantities(prev => ({ ...prev, [line.lineId]: event.target.value }))}
                    className="tabular-nums"
                  />}</FieldError>
                </div>
              </div>
            );
          })}
        </div>
        <FieldError error={submitted ? selectionError : undefined} />
        <div>
          <label htmlFor="po-close-reason" className="mb-1 block text-sm font-medium text-text-secondary">
            Lý do chốt thiếu <span aria-hidden>*</span>
          </label>
          <FieldError error={submitted ? reasonError : undefined}>{(aria) => <Input.TextArea
            {...aria}
            status={aria["aria-invalid"] ? "error" : undefined}
            id="po-close-reason"
            rows={3}
            maxLength={2000}
            showCount
            value={reason}
            disabled={locked}
            onChange={(event) => setReason(event.target.value)}
          />}</FieldError>
        </div>
        <div>
          <PurchaseEvidenceField
            documentId={order.id}
            version={version}
            value={evidenceIds}
            canAttach
            disabled={isLoading || uncertain}
            onChange={setEvidenceIds}
            onAttached={(id, next) => {
              setEvidenceIds(prev => (prev.includes(id) || prev.length >= MAX_EVIDENCE_FILES ? prev : [...prev, id]));
              setVersion(next);
            }}
            onBusy={setEvidenceBusy}
          />
          <p className="mt-1 text-sm text-text-secondary">Không bắt buộc. Nên gắn xác nhận của nhà cung cấp nếu có.</p>
        </div>
        {uncertain && (
          <Alert type="warning" showIcon message="Chưa xác định kết quả chốt thiếu. Thử lại cùng yêu cầu trước khi đóng hộp thoại." />
        )}
      </div>
    </Dialog>
  );
}
