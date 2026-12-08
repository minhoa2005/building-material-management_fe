import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { exactOrZero } from '@shared/lib/exactDecimal';
import { useState } from 'react';
import { WarningOutlined, InfoCircleOutlined, CheckCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Input, Tag, message } from '@shared/ui';
import type {
  EvaluationAcknowledgment,
  ReplenishmentDetail,
  ReplenishmentEvaluation,
  ReplenishmentSourceInput,
} from '@shared/types/replenishments/replenishment.types';
import { useEvaluateReplenishmentMutation } from '../api/replenishmentsApi';
import { formatQuantity } from '@shared/lib/format';
import { useUnitName } from '@shared/lib/useUnitName';
import { replenishmentDateInput } from './replenishmentUtils';

export function ReplenishmentActionAssessment({
  request,
  onConfirmed,
  onAssessmentRequired,
  validationRequest = 0,
  disabled = false,
  mode = 'submit',
}: {
  disabled?: boolean;
  request: ReplenishmentDetail;
  validationRequest?: number;
  onAssessmentRequired?: (required: boolean) => void;
  onConfirmed?: (value: EvaluationAcknowledgment[]) => void;
  mode?: 'submit' | 'review';
}) {
  const unitName = useUnitName();
  const [evaluate, { isLoading }] = useEvaluateReplenishmentMutation();
  const [rows, setRows] = useState<ReplenishmentEvaluation[]>([]);
  const [validated, setValidated] = useState(false);
  const [acknowledgments, setAcknowledgments] = useState<Record<number, { confirmed?: boolean; reason?: string }>>({});
  const [confirmed, setConfirmed] = useState(false);

  const check = async () => {
    setValidated(false);
    setConfirmed(false);
    onConfirmed?.([]);
    try {
      const result = await evaluate({
        requestId: request.id,
        warehouseId: request.warehouse.id,
        neededOn: replenishmentDateInput(request.neededOn),
        lines: request.lines.map((line) => {
          const source = line.sourceInput || { triggerType: 'MANUAL_OTHER' as const };
          const clean: ReplenishmentSourceInput = {
            triggerType: source.triggerType,
            ...(source.documentType && { documentType: source.documentType }),
            ...(source.documentId && { documentId: source.documentId }),
            ...(source.itemId && { itemId: source.itemId }),
            ...(source.version && { version: source.version }),
          };
          return {
            productId: line.product.id,
            source: clean,
            id: line.id,
            enteredUnit: line.enteredUnit,
            enteredQty: String(line.enteredQty),
            ...(line.lotId && { lotId: line.lotId }),
            ...(line.reasonNote && { reasonNote: line.reasonNote }),
          };
        }),
      }).unwrap();
      if (!Array.isArray(result?.data)) throw new Error("Chưa nhận được kết quả kiểm tra nguồn.");
      setRows(result.data);
      onAssessmentRequired?.(result.data.some((row) => row.warningRequired));
      setAcknowledgments({});
    } catch (cause) {
      if (cause instanceof Error) message.error(cause.message);
    }
  };

  const errorsFor = (row: ReplenishmentEvaluation, index: number) => {
    if (!row.warningRequired) return {};
    const reason = acknowledgments[index]?.reason?.trim() ?? '';
    return {
      confirmation: !acknowledgments[index]?.confirmed ? 'Xác nhận nhu cầu độc lập.' : undefined,
      reason: !reason ? 'Nhập lý do giải trình.' : reason.length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined,
    };
  };
  const confirm = () => {
    setValidated(true);
    if (rows.some((row, index) => Object.values(errorsFor(row, index)).some(Boolean))) {
      focusFirstFieldError();
      return;
    }
    onConfirmed?.(
      rows.map((_row, index) => ({
        lineId: request.lines[index].id,
        ...(acknowledgments[index]?.confirmed && { independentNeedConfirmed: true }),
        ...(acknowledgments[index]?.reason?.trim() && {
          independentNeedReason: acknowledgments[index].reason!.trim(),
        }),
      })),
    );
    setConfirmed(true);
    setValidated(false);
  };

  const workflowStatusLabel = (st?: string) => {
    const map: Record<string, string> = {
      DRAFT: 'Bản nháp',
      SUBMITTED: 'Chờ duyệt',
      APPROVED: 'Đã duyệt',
      OPEN: 'Chờ nhận',
      PARTIAL: 'Nhận một phần',
      COMPLETED: 'Hoàn thành',
      CLOSED: 'Hoàn thành',
      CANCELLED: 'Đã hủy',
    };
    return (st && map[st]) || st || '';
  };

  return (
    <section className="space-y-4 border-t border-border-divider py-4">
      <Button variant="outline" leftIcon={<ReloadOutlined />} disabled={disabled} loading={isLoading} onClick={() => void check()}>
        Kiểm tra
      </Button>

      {rows.map((row, index) => {
        const line = request.lines[index];
        const baseUnitLabel = unitName(line?.baseUom?.code);
        const errors = validated || validationRequest > 0 ? errorsFor(row, index) : {};
        const hasOpenRequest = row.warnings?.includes('OPEN_REQUEST');
        const hasIncomingPo = row.warnings?.includes('INCOMING_PO');
        const hasStockSufficient = row.warnings?.includes('STOCK_SUFFICIENT');

        return (
          <div key={row.lineNo} className="p-3 rounded-md border border-border-divider bg-bg-app space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border-divider pb-2">
              <span className="font-semibold text-text-main">
                Dòng {row.lineNo}: {line?.product.name || `Sản phẩm ${row.lineNo}`}
              </span>
              <Tag className="font-mono text-xs /* taste-skill-ignore */">{line?.product.sku || '---'}</Tag>
            </div>

            {/* Cảnh báo OPEN_REQUEST */}
            {hasOpenRequest && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-status-warning font-medium text-xs">
                  <WarningOutlined />
                  <span>Có yêu cầu bổ sung khác đang mở hoặc đã duyệt:</span>
                </div>
                <p className="text-xs text-text-secondary pl-2 tabular-nums">
                  Tổng lượng đang đề nghị / chờ đặt mua: <strong className="text-text-main">{row.pendingRequestQtyBase}</strong> {baseUnitLabel}.
                </p>
                {row.relatedRequests?.length > 0 && (
                  <ul className="list-disc list-inside pl-2 text-xs text-text-secondary space-y-0.5 tabular-nums">
                    {row.relatedRequests.map((rr) => (
                      <li key={`${rr.id}-${rr.qtyBase}`}>
                        Số đề nghị: <strong className="text-text-main">{rr.documentNo}</strong> - Số lượng: <strong>{formatQuantity(rr.qtyBase, baseUnitLabel)}</strong> ({workflowStatusLabel(rr.workflowStatus)})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Cảnh báo INCOMING_PO */}
            {hasIncomingPo && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-status-warning font-medium text-xs">
                  <WarningOutlined />
                  <span>Có đơn mua hàng đang mở chưa nhận đủ:</span>
                </div>
                <p className="text-xs text-text-secondary pl-2 tabular-nums">
                  Tổng lượng hàng đang về: <strong className="text-text-main">{row.incomingQtyBase}</strong> {baseUnitLabel}.
                </p>
                {row.incomingPurchaseOrders?.length > 0 && (
                  <ul className="list-disc list-inside pl-2 text-xs text-text-secondary space-y-0.5 tabular-nums">
                    {row.incomingPurchaseOrders.map((po) => (
                      <li key={`${po.id}-${po.outstandingQtyBase}`}>
                        Đơn mua: <strong className="text-text-main">{po.documentNo}</strong> - Còn thiếu: <strong>{formatQuantity(po.outstandingQtyBase, baseUnitLabel)}</strong> ({workflowStatusLabel(po.workflowStatus)})
                        {po.expectedOn ? ` - Dự kiến: ${po.expectedOn.slice(0, 10)}` : ' - Chưa có ngày dự kiến'}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Cảnh báo STOCK_SUFFICIENT */}
            {hasStockSufficient && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-brand font-medium text-xs">
                  <InfoCircleOutlined />
                  <span>Tồn kho khả dụng hiện tại đủ đáp ứng:</span>
                </div>
                <p className="text-xs text-text-secondary pl-2 tabular-nums">
                  Tồn kho khả dụng: <strong className="text-text-main">{row.availableQtyBase}</strong> {baseUnitLabel}.
                  {row.minimumQtyBase != null && exactOrZero(row.minimumQtyBase).gt(0) ? (
                    <> (Ngưỡng tối thiểu: <strong>{row.minimumQtyBase}</strong> {baseUnitLabel})</>
                  ) : null}
                </p>
              </div>
            )}

            {!row.warningRequired && (
              <div className="flex items-center gap-2 text-status-success font-medium text-xs">
                <CheckCircleOutlined />
                <span>Không phát hiện cảnh báo nguồn hoặc tồn kho.</span>
              </div>
            )}

            {exactOrZero(row.otherWarehouseAvailableQtyBase).gt(0) && (
              <p className="text-xs text-text-secondary pl-2 pt-1 border-t border-border-divider tabular-nums">
                Kho khác có sẵn: <strong className="text-brand">{row.otherWarehouseAvailableQtyBase}</strong> {baseUnitLabel}.
              </p>
            )}

            {/* Phần xác nhận chỉ bắt buộc khi gửi duyệt (mode === 'submit') */}
            {mode === 'submit' && row.warningRequired && (
              <div className="rounded-md border border-status-warning-border bg-status-warning-light p-3 space-y-2 mt-2">
                <Alert type="warning" showIcon message="Có cảnh báo hệ thống cùng kho/sản phẩm. Cần xác nhận nhu cầu độc lập." />
                <FieldError error={errors.confirmation}>{(aria) => <Checkbox
                  {...aria}
                  disabled={disabled}
                  checked={acknowledgments[index]?.confirmed || false}
                  onChange={(event) => {
                    setAcknowledgments((old) => ({
                      ...old,
                      [index]: { ...old[index], confirmed: event.target.checked },
                    }));
                    setConfirmed(false);
                    onConfirmed?.([]);
                  }}
                >
                  <span className="text-xs font-medium">Đây là nhu cầu độc lập</span>
                </Checkbox>}</FieldError>
                <FieldError error={errors.reason}>{(aria) => <Input.TextArea
                  {...aria} status={errors.reason ? "error" : undefined}
                  disabled={disabled}
                  aria-label={`Giải trình nhu cầu độc lập dòng ${row.lineNo}`}
                  value={acknowledgments[index]?.reason || ''}
                  maxLength={2000}
                  rows={2}
                  placeholder="Nhập lý do giải trình nhu cầu độc lập..."
                  className="text-xs"
                  onChange={(event) => {
                    setAcknowledgments((old) => ({
                      ...old,
                      [index]: { ...old[index], reason: event.target.value },
                    }));
                    setConfirmed(false);
                    onConfirmed?.([]);
                  }}
                />}</FieldError>
              </div>
            )}
          </div>
        );
      })}

      <FieldError error={mode === 'submit' && validationRequest > 0 && !confirmed && rows.length > 0 &&
        rows.every((row, index) => Object.values(errorsFor(row, index)).every((error) => !error))
          ? 'Bấm Xác nhận nhu cầu độc lập trước khi gửi duyệt.' : undefined} />
      {mode === 'submit' && rows.length > 0 && (
        <Button variant="outline" leftIcon={<CheckCircleOutlined />} disabled={confirmed || disabled} onClick={confirm}>
          {confirmed ? 'Đã xác nhận' : 'Xác nhận'}
        </Button>
      )}
    </section>
  );
}
