import { useMemo, useRef, useState } from 'react';
import { CheckOutlined, CloseOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Form, Input, Select, Tag, message } from '@shared/ui';
import { vnToday } from '@shared/lib';
import { useGetSupplierNamesQuery } from '@features/suppliers';
import { useGetReplenishmentByIdQuery } from '@features/replenishments/api/replenishmentsApi';
import {
  useUpdatePurchaseOrderMutation,
  type PurchaseOrderDetail,
  type UpdatePurchaseOrderInput,
} from '../../api/purchaseOrdersApi';
import {
  formatScaledDecimal,
  MAX_LINE_NOTE_LENGTH,
  parseDecimalToScaled,
  sumLineAmounts,
  sumScaledQuantitiesByGroup,
  validateLineNote,
  validateUnitPrice,
} from '../../components/purchaseOrderLineUtils';
import { commandErrorMessage, commandResultUncertain } from './purchaseOrderCommandErrors';

interface HeaderValues {
  supplierId: string;
  expectedOn: string;
}

interface DraftLineState {
  localKey: string;
  persistedId?: string;
  rrLineId: string;
  approvalId: string;
  enteredQty: string;
  enteredUomCode: string;
  unitPurchasePrice: string;
  note: string;
  productLabel: string;
  touchedQty?: boolean;
}

const dateInput = (value: string | null) => value
  ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

export function EditPurchaseOrderDraftModal({ order, onClose }: {
  order: PurchaseOrderDetail;
  onClose: () => void;
}) {
  const [form] = Form.useForm<HeaderValues>();
  const [update, { isLoading }] = useUpdatePurchaseOrderMutation();
  const suppliers = useGetSupplierNamesQuery();
  const { data: rrDetailRes } = useGetReplenishmentByIdQuery(order.replenishmentRequestId ?? '', {
    skip: !order.replenishmentRequestId,
  });

  const initialLines = useMemo<DraftLineState[]>(() => {
    const raw = order.draftEdit?.lines ?? [];
    return raw.map((line) => {
      const product = order.lines.find((item) => item.lineId === line.id)?.product;
      return {
        localKey: line.id,
        persistedId: line.id,
        rrLineId: line.rrLineId ?? '',
        approvalId: line.approvalId ?? '',
        enteredQty: line.enteredQty,
        enteredUomCode: line.enteredUomCode ?? 'đơn vị đặt mua',
        unitPurchasePrice: line.unitPurchasePrice ?? '',
        note: line.note ?? '',
        productLabel: product?.name ?? product?.sku ?? line.id,
      };
    });
  }, [order]);

  const [draftLines, setDraftLines] = useState<DraftLineState[]>(initialLines);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<UpdatePurchaseOrderInput | null>(null);
  const submitting = useRef(false);

  const missingSource = !draftLines.length || draftLines.some((line) => !line.rrLineId || !line.approvalId);
  const initialDate = dateInput(order.expectedOn);
  const options = suppliers.data?.data.map((supplier) => ({ value: supplier.id, label: supplier.name })) ?? [];
  if (order.supplier && !options.some((option) => option.value === order.supplier?.id)) {
    options.unshift({ value: order.supplier.id, label: order.supplier.name });
  }

  const limitByRrLine = useMemo(() => {
    const map = new Map<string, bigint>();
    const rr = rrDetailRes?.data;
    if (!rr) return map;
    const links = rr.purchaseLineLinks || [];
    for (const rrLine of rr.lines) {
      const approvedBase = Number(rrLine.approvedQtyBase || 0);
      if (!Number.isFinite(approvedBase) || approvedBase <= 0) continue;
      const otherLinkedBase = links
        .filter((link) => link.replenishmentLineId === rrLine.id && link.purchaseOrder?.id !== order.id)
        .reduce((sum, link) => sum + Number(link.linkedQtyBase || 0), 0);
      const remainingBase = Math.max(0, approvedBase - otherLinkedBase);
      const conv = Number(rrLine.conversionSnapshot || '1') || 1;
      const remainingEntered = conv > 0 ? Math.round((remainingBase / conv) * 1_000_000) / 1_000_000 : remainingBase;
      const scaled = parseDecimalToScaled(remainingEntered);
      if (scaled !== null) map.set(rrLine.id, scaled);
    }
    return map;
  }, [rrDetailRes, order.id]);

  const groupMetaByRrLine = useMemo(() => {
    const totals = sumScaledQuantitiesByGroup(
      draftLines,
      (line) => line.rrLineId,
      (line) => line.enteredQty,
    );
    const counts = new Map<string, number>();
    const uoms = new Map<string, string>();
    for (const line of draftLines) {
      counts.set(line.rrLineId, (counts.get(line.rrLineId) ?? 0) + 1);
      if (!uoms.has(line.rrLineId)) uoms.set(line.rrLineId, line.enteredUomCode);
    }

    const result = new Map<
      string,
      { count: number; totalScaled: bigint; limitScaled: bigint | null; exceedsLimit: boolean; uomCode: string }
    >();
    for (const [rrLineId, count] of counts.entries()) {
      const totalScaled = totals.get(rrLineId)?.totalScaled ?? 0n;
      const limitScaled = limitByRrLine.get(rrLineId) ?? null;
      result.set(rrLineId, {
        count,
        totalScaled,
        limitScaled,
        exceedsLimit: limitScaled !== null && totalScaled > limitScaled,
        uomCode: uoms.get(rrLineId) ?? 'đơn vị đặt mua',
      });
    }
    return result;
  }, [draftLines, limitByRrLine]);

  const linePositionMap = useMemo(() => {
    const seen = new Map<string, number>();
    const positions = new Map<string, number>();
    for (const line of draftLines) {
      const next = (seen.get(line.rrLineId) ?? 0) + 1;
      seen.set(line.rrLineId, next);
      positions.set(line.localKey, next);
    }
    return positions;
  }, [draftLines]);

  const getLineValidation = (line: DraftLineState) => {
    const groupMeta = groupMetaByRrLine.get(line.rrLineId);
    const parsedQty = parseDecimalToScaled(line.enteredQty);
    const showInvalidQty = Boolean(line.touchedQty || submitAttempted);

    let qtyError: string | undefined;
    if (parsedQty === null || parsedQty <= 0n) {
      if (showInvalidQty) {
        qtyError = 'Nhập số lượng lớn hơn 0, dùng dấu chấm cho phần thập phân.';
      }
    } else if (groupMeta?.exceedsLimit && groupMeta.limitScaled !== null) {
      const limitStr = formatScaledDecimal(groupMeta.limitScaled);
      qtyError =
        groupMeta.count > 1
          ? `Tổng các dòng cùng yêu cầu (${formatScaledDecimal(groupMeta.totalScaled)}) vượt phần còn lại (${limitStr} ${line.enteredUomCode}).`
          : `Tối đa ${limitStr} ${line.enteredUomCode}.`;
    }
    const priceError = submitAttempted || line.unitPurchasePrice ? validateUnitPrice(line.unitPurchasePrice) : undefined;
    return { qtyError, noteError: validateLineNote(line.note), priceError };
  };

  const handlePriceChange = (localKey: string, unitPurchasePrice: string) => {
    setDraftLines((prev) => prev.map((l) => (l.localKey === localKey ? { ...l, unitPurchasePrice } : l)));
  };

  const handleQtyChange = (localKey: string, enteredQty: string) => {
    setDraftLines((prev) =>
      prev.map((l) => (l.localKey === localKey ? { ...l, enteredQty, touchedQty: true } : l)),
    );
  };

  const handleNoteChange = (localKey: string, note: string) => {
    setDraftLines((prev) => prev.map((l) => (l.localKey === localKey ? { ...l, note } : l)));
  };

  const handleRemoveLine = (localKey: string) => {
    setDraftLines((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((l) => l.localKey !== localKey);
    });
  };

  const save = async () => {
    if (submitting.current || missingSource) return;
    submitting.current = true;
    setError('');
    setSubmitAttempted(true);
    let payload = pending.current;
    if (!payload) {
      let values: HeaderValues;
      try {
        values = await form.validateFields();
      } catch {
        submitting.current = false;
        return;
      }

      const invalidQty = draftLines.some((line) => {
        const parsed = parseDecimalToScaled(line.enteredQty);
        return parsed === null || parsed <= 0n;
      });
      if (invalidQty) {
        setError('Vui lòng kiểm tra lại số lượng đặt mua ở các dòng.');
        submitting.current = false;
        return;
      }

      if (draftLines.some((line) => Boolean(validateUnitPrice(line.unitPurchasePrice)))) {
        setError('Vui lòng nhập đơn giá mua cho từng dòng.');
        submitting.current = false;
        return;
      }

      const invalidNote = draftLines.some((line) => Boolean(validateLineNote(line.note)));
      if (invalidNote) {
        setError(`Ghi chú dòng tối đa ${MAX_LINE_NOTE_LENGTH} ký tự.`);
        submitting.current = false;
        return;
      }

      // One PO line per RR line; lots are split at inspection and receipt. Older drafts may still hold split lines.
      if (Array.from(groupMetaByRrLine.values()).some((g) => g.count > 1)) {
        setError('Mỗi dòng đề nghị chỉ có một dòng đơn mua. Hãy xóa dòng thừa và gộp số lượng vào dòng đầu.');
        submitting.current = false;
        return;
      }

      const exceededGroup = Array.from(groupMetaByRrLine.values()).some((g) => g.exceedsLimit);
      if (exceededGroup) {
        setError('Tổng số lượng của các dòng cùng yêu cầu vượt quá phần còn lại được phép đặt.');
        submitting.current = false;
        return;
      }

      payload = {
        id: order.id,
        expectedVersion: order.version,
        operationKey: crypto.randomUUID(),
        warehouseId: order.warehouse!.id,
        supplierId: values.supplierId,
        ...(values.expectedOn && {
          expectedOn:
            values.expectedOn === initialDate && order.expectedOn
              ? order.expectedOn
              : new Date(`${values.expectedOn}T00:00:00+07:00`).toISOString(),
        }),
        lines: draftLines.map((line) => {
          const trimmedNote = line.note.trim();
          return {
            ...(line.persistedId ? { id: line.persistedId } : {}),
            rrLineId: line.rrLineId,
            approvalId: line.approvalId,
            enteredQty: line.enteredQty.trim(),
            unitPurchasePrice: line.unitPurchasePrice.trim(),
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
        }),
      };
    }
    pending.current = payload;
    try {
      await update(payload).unwrap();
      pending.current = null;
      message.success('Đã lưu nháp đơn mua. Bạn có thể mở đơn khi thông tin đã đúng.');
      onClose();
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      setError(commandErrorMessage(failure));
    } finally {
      submitting.current = false;
    }
  };

  const locked = isLoading || uncertain;
  return (
    <Dialog
      open
      title={`Sửa đơn nháp ${order.documentNo}`}
      width={880}
      onClose={() => {
        if (!submitting.current && !uncertain) onClose();
      }}
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" leftIcon={<CloseOutlined />} disabled={locked} onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="primary"
            leftIcon={uncertain ? <ReloadOutlined /> : <CheckOutlined />}
            loading={isLoading}
            disabled={missingSource}
            aria-label={uncertain ? 'Thử lại' : 'Lưu'}
            onClick={() => void save()}
          >
            {uncertain ? 'Thử lại' : 'Lưu'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4">
        <p>
          Kho nhận: <strong>{order.warehouse?.name}</strong>. Lưu thay đổi vẫn giữ đơn mua ở trạng thái Nháp.
        </p>
        {missingSource && (
          <Alert
            type="warning"
            showIcon
            message="Thiếu liên kết đề nghị nhập hàng. Đóng cửa sổ và tải lại đơn mua."
          />
        )}
        {error && <Alert type="error" showIcon message={error} />}
        {uncertain && (
          <Alert
            type="warning"
            showIcon
            message="Chưa xác định kết quả lưu. Thử lại cùng yêu cầu trước khi sửa tiếp hoặc đóng form."
          />
        )}
        <Form
          form={form}
          layout="vertical"
          disabled={locked}
          initialValues={{
            supplierId: order.supplier?.id,
            expectedOn: initialDate,
          }}
        >
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item
              name="supplierId"
              label="Nhà cung cấp"
              rules={[{ required: true, message: 'Chọn nhà cung cấp.' }]}
            >
              <Select loading={suppliers.isFetching} options={options} showSearch optionFilterProp="label" />
            </Form.Item>
            <Form.Item
              name="expectedOn"
              label="Ngày dự kiến giao"
              rules={[{
                // A saved date stays as is; a newly chosen one may not be in the past.
                validator: (_, value?: string) => value && value !== initialDate && value < vnToday()
                  ? Promise.reject(new Error('Không được trước hôm nay.'))
                  : Promise.resolve(),
              }]}
            >
              <Input type="date" min={vnToday()} />
            </Form.Item>
          </div>
          {suppliers.isError && (
            <Alert
              type="warning"
              message="Không tải được danh sách nhà cung cấp. Có thể giữ nhà cung cấp hiện tại hoặc thử lại."
              action={<Button icon={<ReloadOutlined />} onClick={() => void suppliers.refetch()}>Thử lại</Button>}
            />
          )}
        </Form>

        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-text-main m-0">Số lượng, đơn giá &amp; ghi chú từng dòng ({draftLines.length} dòng)</h3>
          <span className="text-sm text-text-secondary tabular-nums">
            Tổng tiền: <strong className="text-brand">{Number(sumLineAmounts(draftLines)).toLocaleString('vi-VN')} VND</strong>
          </span>
        </div>
        <div className="max-h-[48vh] overflow-y-auto space-y-3 pr-1">
          {draftLines.map((line) => {
            const pos = linePositionMap.get(line.localKey) ?? 1;
            const groupMeta = groupMetaByRrLine.get(line.rrLineId);
            const groupCount = groupMeta?.count ?? 1;
            const { qtyError, noteError, priceError } = getLineValidation(line);
            const qtyAria =
              pos > 1 ? `Số lượng đặt mua ${line.productLabel} (dòng ${pos})` : `Số lượng đặt mua ${line.productLabel}`;
            const noteAria =
              pos > 1 ? `Ghi chú ${line.productLabel} (dòng ${pos})` : `Ghi chú ${line.productLabel}`;

            return (
              <div
                key={line.localKey}
                className="rounded-lg border border-border-divider bg-white p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-text-main">
                      {line.productLabel} ({line.enteredUomCode})
                    </span>
                    {groupCount > 1 && (
                      <Tag color={pos > 1 ? 'blue' : 'default'} className="text-xs m-0">
                        Dòng {pos}/{groupCount}
                      </Tag>
                    )}
                    {groupMeta && (groupMeta.limitScaled !== null || groupCount > 1) && (
                      <span
                        className={`text-xs tabular-nums ${
                          groupMeta.exceedsLimit ? 'text-rose-600 font-medium' : 'text-text-secondary'
                        }`}
                      >
                        Tổng nhóm: {formatScaledDecimal(groupMeta.totalScaled)}
                        {groupMeta.limitScaled !== null ? ` / ${formatScaledDecimal(groupMeta.limitScaled)} ${groupMeta.uomCode}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {pos > 1 && draftLines.length > 1 && (
                      <Button
                        size="small"
                        variant="danger-outline"
                        icon={<DeleteOutlined />}
                        disabled={locked}
                        aria-label={`Xóa dòng ${line.productLabel} (dòng ${pos})`}
                        onClick={() => handleRemoveLine(line.localKey)}
                      >
                        Xóa dòng
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Đơn giá (VND)
                    </label>
                    <Input
                      inputMode="decimal"
                      aria-label={`Đơn giá mua ${line.productLabel}${pos > 1 ? ` (dòng ${pos})` : ''}`}
                      placeholder="Nhập giá..."
                      value={line.unitPurchasePrice}
                      disabled={locked}
                      onChange={(e) => handlePriceChange(line.localKey, e.target.value)}
                      className={`tabular-nums ${priceError ? 'border-rose-500! focus:border-rose-500!' : ''}`}
                    />
                    {priceError && <div className="text-xs text-rose-600 mt-1">{priceError}</div>}
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Số lượng ({line.enteredUomCode})
                    </label>
                    <Input
                      inputMode="decimal"
                      aria-label={qtyAria}
                      placeholder="Nhập số lượng..."
                      value={line.enteredQty}
                      disabled={locked}
                      onChange={(e) => handleQtyChange(line.localKey, e.target.value)}
                      className={`tabular-nums ${qtyError ? 'border-rose-500! focus:border-rose-500!' : ''}`}
                    />
                    {qtyError && <div className="text-xs text-rose-600 mt-1">{qtyError}</div>}
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Ghi chú (tùy chọn)
                    </label>
                    <Input
                      aria-label={noteAria}
                      placeholder="VD: Lô TA2311..."
                      maxLength={MAX_LINE_NOTE_LENGTH}
                      value={line.note}
                      disabled={locked}
                      onChange={(e) => handleNoteChange(line.localKey, e.target.value)}
                      className={noteError ? 'border-rose-500! focus:border-rose-500!' : ''}
                    />
                    {noteError && <div className="text-xs text-rose-600 mt-1">{noteError}</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}
