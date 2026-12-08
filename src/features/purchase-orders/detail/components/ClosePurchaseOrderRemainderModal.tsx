import { commandConflict } from "@shared/lib/commandReceipt";
import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeftOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, message } from '@shared/ui';
import {
  useClosePurchaseOrderRemainderMutation,
  purchaseOrdersApi,
} from '../../api/purchaseOrdersApi';
import type {
  ClosePurchaseOrderRemainderInput,
  PurchaseOrderDetail,
} from '@shared/types/purchase-orders/purchase-order.types';
import { readDocumentDecimal } from '@shared/lib/unitQuantity';
import { useUnitName } from '@shared/lib/useUnitName';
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

export function ClosePurchaseOrderRemainderModal({ order: initialOrder, onClose }: ClosePurchaseOrderRemainderModalProps) {
  const unitName = useUnitName();
  const [refreshOrder, latest] = purchaseOrdersApi.useLazyGetPurchaseOrderQuery();
  const order = latest.currentData?.data ?? initialOrder;
  const [close, { isLoading }] = useClosePurchaseOrderRemainderMutation();
  const [initialLines] = useState(() => initialOrder.lines.filter(line => closableQuantity(line).gt(0)));
  const lines = useMemo(
    () => initialLines.map((line) => {
      const refreshed = order.lines.find(item => item.lineId === line.lineId);
      return { line: refreshed ?? line, closable: refreshed ? closableQuantity(refreshed) : new ExactDecimal(0) };
    }),
    [initialLines, order.lines],
  );
  const [quantities, setQuantities] = useState<Record<string, string>>(
    () => Object.fromEntries(lines.map(({ line, closable }) => [line.lineId, closable.toFixed()])),
  );
  const [reason, setReason] = useState('');
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  // Attaching evidence advances the PO version.
  const [version, setVersion] = useState(order.version);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<ClosePurchaseOrderRemainderInput | null>(null);

  const readQuantity = (line: PurchaseOrderDetail['lines'][number], raw = quantities[line.lineId]) =>
    readDocumentDecimal(raw, { allowZero: true, optional: true, whole: line.productSpec?.wholeBaseUnits });
  const lineError = (line: PurchaseOrderDetail['lines'][number], closable: ReturnType<typeof closableQuantity>, raw?: string) => {
    const result = readQuantity(line, raw);
    return result.error ?? (result.value?.gt(closable) ? 'Tối đa ' + closable.toFixed() : undefined);
  };

  const hasSelection = lines.some(({ line }) => readQuantity(line).value?.gt(0));
  const selectionError = !hasSelection ? 'Nhập lượng chốt thiếu cho ít nhất một dòng.' : undefined;
  const reasonError = !reason.trim() ? 'Vui lòng nhập lý do chốt thiếu.'
    : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined;

  const submit = async () => {
    if (isLoading || evidenceBusy) return;
    let payload = pending.current;
    if (!payload) {
      setSubmitted(true);
      setTouched(Object.fromEntries(lines.map(({ line, closable }) => [line.lineId, Boolean(lineError(line, closable))])));
      if (order.hasDraftInspection || selectionError || reasonError ||
        lines.some(({ line, closable }) => lineError(line, closable))) {
        focusFirstFieldError();
        return;
      }
      const selected = lines
        .flatMap(({ line }) => {
          const value = readQuantity(line).value;
          return value?.gt(0) ? [{ poLineId: line.lineId, qtyBase: value.toFixed() }] : [];
        });
      payload = {
        id: order.id, expectedVersion: Math.max(version, order.version), operationKey: crypto.randomUUID(), reason: reason.trim(),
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
      if (commandConflict(failure)) {
        void refreshOrder(order.id);
        message.warning('Phần còn thiếu của đơn mua đã thay đổi. Kiểm tra lại số lượng.');
      }
      if (failure instanceof Error) message.error(failure.message);
    }
  };

  const locked = isLoading || latest.isFetching || uncertain || evidenceBusy;
  const blocked = order.hasDraftInspection === true;
  return (
    <Dialog
      open
      title={`Chốt thiếu ${order.documentNo}`}
      onClose={() => { if (!locked) onClose(); }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} disabled={locked} onClick={onClose}>Quay lại</Button>
          <Button aria-label={uncertain ? 'Thử lại' : 'Chốt thiếu'} variant="danger" leftIcon={uncertain ? <ReloadOutlined /> : <StopOutlined />} loading={isLoading} disabled={!uncertain && (!lines.length || latest.isFetching || evidenceBusy || blocked)} onClick={() => void submit()}>
            {uncertain ? 'Thử lại' : 'Chốt thiếu'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4">
        <Alert
          type="warning"
          showIcon
          message={
            order.sourceMode === 'DIRECT'
              ? 'Phần chốt thiếu bị hủy vĩnh viễn. Hàng đã nhận và phiếu nhập nháp không bị ảnh hưởng.'
              : 'Phần chốt thiếu bị hủy vĩnh viễn và không đặt lại được từ đề nghị nhập hàng này. Hàng đã nhận và phiếu nhập nháp không bị ảnh hưởng.'
          }
        />
        {blocked && (
          <Alert type="error" showIcon message="PO còn phiếu nhập kho nháp. Nhập kho hoặc hủy phiếu trước khi chốt thiếu." />
        )}
        {!lines.length && <Alert type="info" showIcon message="Không còn lượng chưa nhận nào có thể chốt thiếu." />}
        <div className="space-y-3">
          {lines.map(({ line, closable }) => {
            const unit = unitName(line.baseUom?.code);
            // Plain decimals (no vi-VN grouping), the same format the quantity box accepts and its error shows.
            const unitText = unit || '(thiếu ĐVT)';
            const fieldError = touched[line.lineId] ? lineError(line, closable) : undefined;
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
                    onChange={(event) => {
                      const value = event.target.value;
                      setQuantities(prev => ({ ...prev, [line.lineId]: value }));
                      if (fieldError && !lineError(line, closable, value)) {
                        setTouched(prev => ({ ...prev, [line.lineId]: false }));
                      }
                    }}
                    onBlur={() => setTouched(prev => ({ ...prev, [line.lineId]: Boolean(lineError(line, closable)) }))}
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
