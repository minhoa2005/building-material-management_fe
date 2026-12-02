import { formatViQty } from '@shared/lib/unitQuantity';
import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import { useMemo, useRef, useState } from 'react';
import { CheckOutlined, CloseOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Form, Input, Select, Tag, message } from '@shared/ui';
import { formatCurrency, normalizeQuantity, vnToday, VND_ONLY } from '@shared/lib';
import { useGetSupplierNamesQuery } from '@features/suppliers';
import { useGetReplenishmentByIdQuery, useGetReplenishmentOptionsQuery } from '@features/replenishments';
import {
  useUpdatePurchaseOrderMutation,
  type PurchaseOrderDetail,
  type UpdatePurchaseOrderInput,
} from '../../api/purchaseOrdersApi';
import {
  exceedsQuantityLimit,
  formatLineAmount,
  formatPricingQuantity,
  formatUomLabel,
  MAX_LINE_NOTE_LENGTH,
  maxEnteredQty,
  maxEnteredQtyInGroup,
  orderedBaseNote,
  parsePurchaseDecimal,
  sumLineAmounts,
  quantityLimitText,
  rrLineAllowance,
  validateLineNote,
  validateUnitPrice,
} from '../../components/purchaseOrderLineUtils';
import { commandErrorMessage, commandResultUncertain } from './purchaseOrderCommandErrors';
import { PriceUnitInput } from '../../components/PriceUnitInput';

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
  priceUnit: string;
  note: string;
  productId?: string;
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
    refetchOnMountOrArgChange: true,
  });

  const unitOptions = useGetReplenishmentOptionsQuery({ mode: 'FILTER', includePriceUnits: true });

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
        enteredUomCode: line.enteredUomCode ?? '',
        productId: product?.id,
        unitPurchasePrice: line.unitPurchasePrice ?? '',
        priceUnit: line.priceUnit ?? '',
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

  const unitsFor = (line: DraftLineState) => unitOptions.data?.data?.products?.find((p) => p.id === line.productId)?.units ?? [];
  const priceUnitsFor = (line: DraftLineState) => unitOptions.data?.data?.products?.find((p) => p.id === line.productId)?.priceUnits ?? [];
  const priceUnitFor = (line: DraftLineState) => priceUnitsFor(line).find((unit) => unit.code === line.priceUnit);
  const sourceFor = (line: DraftLineState) => rrDetailRes?.data?.lines.find((rrLine) => rrLine.id === line.rrLineId);
  const unitCodeFor = (line: DraftLineState) => line.enteredUomCode || sourceFor(line)?.enteredUom?.code || '';
  const unitNameFor = (line: DraftLineState) => {
    const code = unitCodeFor(line);
    const matched = unitsFor(line).find((unit) => unit.code === code);
    if (matched) return formatUomLabel(matched, code);
    const source = sourceFor(line);
    if (source?.enteredUom?.code === code) return formatUomLabel(source.enteredUom, code);
    return code;
  };

  const limitFor = (line: DraftLineState, unitCode = unitCodeFor(line)) => limitContextFor(line, unitCode)?.limit ?? null;

  const limitContextFor = (line: DraftLineState, unitCode = unitCodeFor(line)) => {
    const source = sourceFor(line);
    if (!source) return null;
    const unit = unitsFor(line).find((option) => option.code === unitCode);
    const isSource = unitCode === (source.enteredUom?.code ?? line.enteredUomCode);
    // Same order as the BE: a saved line keeping its unit keeps its saved factor, the RR unit keeps the RR snapshot
    // (a lot carton may differ from the product default), any other unit reads the current catalogue factor.
    const saved = order.lines.find((item) => item.lineId === line.persistedId);
    const factor = saved?.baseUnitsPerUnit && saved.enteredUnit === unitCode
      ? saved.baseUnitsPerUnit
      : isSource ? source.conversionSnapshot : unit?.basePerUnit;
    if (!factor) return null;
    const otherLinks = (rrDetailRes?.data?.purchaseLineLinks ?? [])
      .filter((link) => link.replenishmentLineId === source.id && link.purchaseOrder?.id !== order.id);
    const otherLinkedBase = otherLinks.reduce((sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)), new ExactDecimal(0)).toFixed();
    const areaMm2 = isSource ? source.enteredUom?.areaMm2 : unit?.areaMm2;
    const isCarton = Boolean(unit ? unit.isCarton : isSource ? source.enteredUom?.isCarton : false);
    const isBase = unitCode === source.baseUom?.code;
    const wholeBaseUnits = source.product?.wholeBaseUnits !== false;
    const roundArea = Boolean(wholeBaseUnits && areaMm2 != null && !isBase);
    const allowance = rrLineAllowance(source.approvedQtyBase, otherLinks, wholeBaseUnits, saved?.orderedQtyBase);
    const remainingBase = allowance.looseCap;
    const limit = maxEnteredQtyInGroup(allowance, factor, roundArea, isCarton);
    // A unit change refills what is still open, not the quantity a saved line is allowed to keep.
    const prefill = maxEnteredQty(allowance.remaining, factor, roundArea, isCarton);
    return { limit, prefill, factor, roundArea, isCarton, isBase, wholeBaseUnits, remainingBase, otherLinkedBase, source };
  };

  const handleUnitChange = (line: DraftLineState, enteredUomCode: string) => {
    const ctx = limitContextFor(line, enteredUomCode);
    if (!ctx) return;
    const enteredQty = (ctx.isCarton ? ctx.prefill.packaged : ctx.prefill.exact).replace(/^0$/, '');
    setDraftLines((prev) => prev.map((l) => l.localKey === line.localKey ? { ...l, enteredUomCode, enteredQty } : l));
  };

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
    const context = limitContextFor(line);
    const limit = context?.limit ?? null;
    const parsedQty = parsePurchaseDecimal(line.enteredQty);
    const showInvalidQty = Boolean(line.touchedQty || submitAttempted);

    let qtyError: string | undefined;
    if (!parsedQty?.gt(0)) {
      if (showInvalidQty) {
        qtyError = 'Nhập số lượng lớn hơn 0, dùng dấu chấm cho phần thập phân.';
      }
    } else if (
      context &&
      (context.isCarton || (context.isBase && context.wholeBaseUnits)) &&
      !parsedQty.isInteger()
    ) {
      qtyError = context.isCarton
        ? 'Số thùng phải là số nguyên'
        : 'Số lượng theo đơn vị gốc phải là số nguyên';
    } else if (limit && exceedsQuantityLimit(parsedQty, limit)) {
      qtyError = quantityLimitText(limit, unitNameFor(line));
    } else if (context) {
      const normalized = normalizeQuantity(line.enteredQty, {
        basePerUnit: context.factor, isCarton: context.isCarton, isBase: context.isBase,
        areaMm2: context.roundArea ? '1' : null,
      }, context.wholeBaseUnits);
      if (normalized.error) {
        qtyError = normalized.error;
      } else if (context.roundArea && exactOrZero(normalized.qtyBase).gt(context.remainingBase)) {
        qtyError = quantityLimitText(context.limit, unitNameFor(line));
      }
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

  const handleQtyBlur = (line: DraftLineState) => {
    if (!line.enteredQty.trim()) return;
    const ctx = limitContextFor(line);
    if (!ctx) return;
    const norm = normalizeQuantity(
      line.enteredQty,
      {
        code: unitCodeFor(line),
        basePerUnit: ctx.factor,
        isCarton: ctx.isCarton,
        areaMm2: ctx.roundArea ? '1' : null,
        isBase: ctx.isBase,
      },
      ctx.wholeBaseUnits,
    );
    if (!norm.error && norm.enteredQty && norm.enteredQty !== line.enteredQty) {
      setDraftLines((prev) =>
        prev.map((l) => (l.localKey === line.localKey ? { ...l, enteredQty: norm.enteredQty, touchedQty: true } : l)),
      );
    }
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
        const parsed = parsePurchaseDecimal(line.enteredQty);
        return !parsed?.gt(0);
      });
      if (invalidQty) {
        setError('Vui lòng kiểm tra lại số lượng đặt mua ở các dòng.');
        submitting.current = false;
        return;
      }

      if (draftLines.some((line) => !priceUnitFor(line) || Boolean(validateUnitPrice(line.unitPurchasePrice)))) {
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
      if (new Set(draftLines.map((line) => line.rrLineId)).size !== draftLines.length) {
        setError('Mỗi dòng đề nghị chỉ có một dòng đơn mua. Hãy xóa dòng thừa và gộp số lượng vào dòng đầu.');
        submitting.current = false;
        return;
      }

      if (draftLines.some((line) => getLineValidation(line).qtyError)) {
        setError('Số lượng đặt mua vượt giới hạn của một hoặc nhiều dòng.');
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
          const ctx = limitContextFor(line);
          const norm = ctx?.roundArea
            ? normalizeQuantity(
                line.enteredQty,
                {
                  code: unitCodeFor(line),
                  basePerUnit: ctx.factor,
                  isCarton: ctx.isCarton,
                  areaMm2: '1',
                  isBase: ctx.isBase,
                },
                ctx.wholeBaseUnits,
              )
            : null;
          return {
            ...(line.persistedId ? { id: line.persistedId } : {}),
            rrLineId: line.rrLineId,
            approvalId: line.approvalId,
            enteredQty: norm && !norm.error ? norm.enteredQty : line.enteredQty.trim(),
            uomCode: unitCodeFor(line),
            priceUnit: line.priceUnit,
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
            disabled={missingSource || (!uncertain && draftLines.some((line) => !priceUnitFor(line)))}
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
          <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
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
            Tổng tiền:{' '}
            <strong className="text-brand">
              {formatCurrency(
                sumLineAmounts(
                  draftLines.map((l) => {
                    const ctx = limitContextFor(l);
                    return {
                      unitPurchasePrice: l.unitPurchasePrice,
                      enteredQty: l.enteredQty,
                      factor: ctx?.factor,
                      roundArea: ctx?.roundArea,
                      priceUnitsPerBase: priceUnitFor(l)?.priceUnitsPerBase,
                    };
                  }),
                ),
                undefined,
                VND_ONLY,
              )}
            </strong>
          </span>
        </div>
        {unitOptions.isError && (
          <Alert
            type="warning"
            message="Không tải được đơn vị đặt và đơn vị tính giá."
            action={<Button onClick={() => void unitOptions.refetch()}>Thử lại</Button>}
          />
        )}
        <div className="max-h-[48vh] overflow-y-auto space-y-3 pr-1">
          {draftLines.map((line) => {
            const pos = linePositionMap.get(line.localKey) ?? 1;
            const groupCount = draftLines.filter((row) => row.rrLineId === line.rrLineId).length;
            const unitCode = unitCodeFor(line);
            const unitName = unitNameFor(line);
            const hintId = `po-edit-quantity-${line.localKey}`;
            const unitChoices = unitsFor(line).map((unit) => ({ value: unit.code, label: formatUomLabel(unit) }));
            if (!unitChoices.some((option) => option.value === unitCode)) {
              const source = sourceFor(line);
              const fallbackLabel = source?.enteredUom?.code === unitCode
                ? formatUomLabel(source.enteredUom, unitCode)
                : unitCode || 'Đơn vị trên phiếu đề nghị';
              unitChoices.unshift({ value: unitCode, label: fallbackLabel });
            }
            const limit = limitFor(line);
            const priceUnit = priceUnitFor(line);
            const priceUnitLabel = formatUomLabel(priceUnit, line.priceUnit);
            const { qtyError, noteError, priceError } = getLineValidation(line);
            const qtyAria =
              pos > 1 ? `Số lượng đặt mua ${line.productLabel} (dòng ${pos})` : `Số lượng đặt mua ${line.productLabel}`;
            const noteAria =
              pos > 1 ? `Ghi chú ${line.productLabel} (dòng ${pos})` : `Ghi chú ${line.productLabel}`;

            return (
              <div
                key={line.localKey}
                className="rounded-md border border-border-divider bg-white p-3 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-text-main">
                      {line.productLabel}
                    </span>
                    {groupCount > 1 && (
                      <Tag color={pos > 1 ? 'blue' : 'default'} className="text-xs m-0">
                        Dòng {pos}/{groupCount}
                      </Tag>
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-sm font-medium text-text-secondary">Đơn vị đặt</div>
                    <Select
                      aria-label={`Đơn vị đặt ${line.productLabel}`}
                      className="w-full"
                      value={unitCode}
                      options={unitChoices}
                      loading={unitOptions.isFetching}
                      disabled={locked || !sourceFor(line)}
                      onChange={(value) => handleUnitChange(line, value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Đơn giá
                    </label>
                    <PriceUnitInput
                      price={line.unitPurchasePrice}
                      priceUnitCode={line.priceUnit || undefined}
                      unitOptions={priceUnitsFor(line).map((unit) => ({ code: unit.code, label: formatUomLabel(unit) }))}
                      priceAriaLabel={`Đơn giá mua ${line.productLabel}${pos > 1 ? ` (dòng ${pos})` : ''}`}
                      unitAriaLabel={`Tính giá theo ${line.productLabel}`}
                      priceDisabled={locked || !priceUnit}
                      unitDisabled={locked}
                      loading={unitOptions.isFetching}
                      priceStatus={priceError ? 'error' : undefined}
                      unitStatus={!unitOptions.isFetching && unitOptions.isSuccess && !priceUnit ? 'error' : undefined}
                      onPriceChange={(val) => handlePriceChange(line.localKey, val)}
                      onPriceUnitChange={(priceUnit) =>
                        setDraftLines((prev) =>
                          prev.map((row) =>
                            row.localKey === line.localKey ? { ...row, priceUnit, unitPurchasePrice: '' } : row,
                          ),
                        )
                      }
                    />
                    {!unitOptions.isFetching && unitOptions.isSuccess && !priceUnit && (
                      <div className="text-sm text-status-danger mt-1">Chọn đơn vị tính giá hiện hành và nhập lại đơn giá.</div>
                    )}
                    {priceError ? (
                      <div className="text-xs text-status-danger mt-1">{priceError}</div>
                    ) : (() => {
                      const ctx = limitContextFor(line);
                      const pricing = {
                        enteredQty: line.enteredQty, factor: ctx?.factor, roundArea: ctx?.roundArea,
                        priceUnitsPerBase: priceUnit?.priceUnitsPerBase,
                      };
                      const lineAmt = formatLineAmount(pricing, line.unitPurchasePrice);
                      return lineAmt !== null && (
                        <div className="text-xs text-text-secondary mt-1 tabular-nums">
                          {formatPricingQuantity(pricing)} {priceUnitLabel} × {line.unitPurchasePrice}{' '}
                          = <strong className="text-text-main">{lineAmt} VNĐ</strong>
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Số lượng ({unitName})
                    </label>
                    <Input
                      inputMode="decimal"
                      aria-label={qtyAria}
                      aria-invalid={Boolean(qtyError)}
                      aria-describedby={qtyError || limit ? hintId : undefined}
                      status={qtyError ? 'error' : undefined}
                      placeholder="Nhập số lượng..."
                      value={line.enteredQty}
                      disabled={locked}
                      onChange={(e) => handleQtyChange(line.localKey, e.target.value)}
                      onBlur={() => handleQtyBlur(line)}
                      className="tabular-nums"
                    />
                    {qtyError ? (
                      <div id={hintId} className="mt-1 text-sm text-status-danger">{qtyError}</div>
                    ) : limit && (
                      <div id={hintId} className="mt-1 text-sm text-text-secondary">{quantityLimitText(limit, unitName)}</div>
                    )}
                    {!qtyError && (() => {
                      const context = limitContextFor(line);
                      if (!context) return null;
                      const baseLabel = formatUomLabel(context.source.baseUom);
                      const showBaseNote = unitCode !== context.source.baseUom?.code;
                      const note = showBaseNote
                        ? orderedBaseNote(line.enteredQty, context.factor, context.roundArea, context.remainingBase, baseLabel)
                        : null;
                      return (
                        <>
                          {note && <div className="mt-0.5 text-(length:--font-size-sm) text-status-info tabular-nums">{note}</div>}
                          {exactOrZero(context.otherLinkedBase).gt(0) && (
                            <div className="mt-0.5 text-(length:--font-size-sm) text-text-secondary tabular-nums">
                              Đã duyệt: {formatViQty(context.source.approvedQtyBase ?? '0')} {baseLabel}
                              {' · '}
                              Đơn khác đã đặt: {formatViQty(context.otherLinkedBase)} {baseLabel}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  <div>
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
                      className={noteError ? 'border-status-danger! focus:border-status-danger!' : ''}
                    />
                    {noteError && <div className="text-xs text-status-danger mt-1">{noteError}</div>}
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
