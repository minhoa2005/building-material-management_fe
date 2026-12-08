import { commandConflict } from "@shared/lib/commandReceipt";
import { cartonLabel, useUomCatalog } from '@shared/lib/useUnitName';
import { formatViQty, isSavedCarton } from '@shared/lib/unitQuantity';
import { ExactDecimal, exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import { useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { CheckOutlined, CloseOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, DatePicker, Dialog, Input, Select, Tag, message } from '@shared/ui';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { baseApi, formatCurrency, vnToday, VND_ONLY } from '@shared/lib';
import { useGetSupplierNamesQuery } from '@features/suppliers';
import { useGetReplenishmentByIdQuery, useGetReplenishmentOptionsQuery } from '@features/replenishments';
import {
  useUpdatePurchaseOrderMutation,
  purchaseOrdersApi,
} from '../../api/purchaseOrdersApi';
import type { PurchaseOrderDetail, UpdatePurchaseOrderInput } from '@shared/types/purchase-orders/purchase-order.types';
import {
  exceedsPurchaseBaseAllowance,
  formatLineAmount,
  formatPricingQuantity,
  formatUomLabel,
  isReplenishmentStalePurchaseError,
  MAX_LINE_NOTE_LENGTH,
  maxEnteredQty,
  maxEnteredQtyInGroup,
  orderedBaseNote,
  parsePurchaseDecimal,
  normalizePurchaseQuantity,
  purchaseLineAmountError,
  purchaseTotalError,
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
  touchedPrice?: boolean;
}

const dateInput = (value: string | null) => value
  ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

export function EditPurchaseOrderDraftModal({ order: initialOrder, onClose }: {
  order: PurchaseOrderDetail;
  onClose: () => void;
}) {
  const dispatch = useDispatch();
  const [refreshOrder, latest] = purchaseOrdersApi.useLazyGetPurchaseOrderQuery();
  const order = latest.currentData?.data ?? initialOrder;
  const formRef = useRef<HTMLDivElement>(null);
  const initialDate = dateInput(initialOrder.expectedOn);
  const [values, setValues] = useState<HeaderValues>(() => ({ supplierId: order.supplier?.id ?? '', expectedOn: initialDate }));
  const [update, { isLoading }] = useUpdatePurchaseOrderMutation();
  const suppliers = useGetSupplierNamesQuery();
  const { data: rrDetailRes, refetch: refreshRr } = useGetReplenishmentByIdQuery(order.replenishmentRequestId ?? '', {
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
        enteredQty: parseExactDecimal(line.enteredQty)?.toFixed() ?? line.enteredQty,
        enteredUomCode: line.enteredUomCode ?? '',
        productId: product?.id,
        unitPurchasePrice: parseExactDecimal(line.unitPurchasePrice)?.toFixed() ?? line.unitPurchasePrice ?? '',
        priceUnit: line.priceUnit ?? '',
        note: line.note ?? '',
        productLabel: product?.name ?? product?.sku ?? line.id,
      };
    });
  }, [order]);

  const [draftLines, setDraftLines] = useState<DraftLineState[]>(initialLines);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<UpdatePurchaseOrderInput | null>(null);
  const submitting = useRef(false);

  const missingSource = !order.warehouse?.id || !draftLines.length ||
    draftLines.some((line) => !line.rrLineId || !line.approvalId);
  const validateHeader = () => ({
    supplier: !values.supplierId ? 'Chọn nhà cung cấp.' : undefined,
    date: values.expectedOn && values.expectedOn !== initialDate && values.expectedOn < vnToday()
      ? 'Không được trước hôm nay.' : undefined,
  });
  const headerErrors = submitAttempted ? validateHeader() : undefined;
  const options = suppliers.data?.data.map((supplier) => ({ value: supplier.id, label: supplier.name })) ?? [];
  if (order.supplier && !options.some((option) => option.value === order.supplier?.id)) {
    options.unshift({ value: order.supplier.id, label: order.supplier.name });
  }

  const { unitName: nameOf, lookupName } = useUomCatalog();
  const unitsFor = (line: DraftLineState) => unitOptions.data?.data?.products?.find((p) => p.id === line.productId)?.units ?? [];
  const priceUnitsFor = (line: DraftLineState) => unitOptions.data?.data?.products?.find((p) => p.id === line.productId)?.priceUnits ?? [];
  const priceUnitFor = (line: DraftLineState) => priceUnitsFor(line).find((unit) => unit.code === line.priceUnit);
  const sourceFor = (line: DraftLineState) => rrDetailRes?.data?.lines.find((rrLine) => rrLine.id === line.rrLineId);
  const unitCodeFor = (line: DraftLineState) => line.enteredUomCode || sourceFor(line)?.enteredUom?.code || '';
  const unitNameFor = (line: DraftLineState) => {
    const code = unitCodeFor(line);
    const matched = unitsFor(line).find((unit) => unit.code === code);
    if (matched) return formatUomLabel(matched, code, lookupName);
    return nameOf(code);
  };

  const limitFor = (line: DraftLineState, unitCode = unitCodeFor(line)) => limitContextFor(line, unitCode)?.limit ?? null;

  const limitContextFor = (line: DraftLineState, unitCode = unitCodeFor(line)) => {
    const source = sourceFor(line);
    if (!source) return null;
    const unit = unitsFor(line).find((option) => option.code === unitCode);
    const isSource = unitCode === (source.enteredUnit || source.enteredUom?.code);
    // Same order as the BE: a saved line keeping its unit keeps its saved factor, the RR unit keeps the RR snapshot
    // (a lot carton may differ from the product default), any other unit reads the current catalogue factor.
    const saved = order.lines.find((item) => item.lineId === line.persistedId);
    const draft = order.draftEdit?.lines.find((item) => item.id === line.persistedId);
    const kept = unitCode === (draft?.enteredUomCode ?? saved?.enteredUnit);
    const factor = kept ? draft?.baseUnitsPerUnit ?? saved?.baseUnitsPerUnit
      : isSource ? source.conversionSnapshot : unit?.basePerUnit;
    if (!factor) return null;
    const otherLinks = (rrDetailRes?.data?.purchaseLineLinks ?? [])
      .filter((link) => link.replenishmentLineId === source.id && link.purchaseOrder?.id !== order.id);
    const otherLinkedBase = otherLinks.reduce((sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)), new ExactDecimal(0)).toFixed();
    const baseUnit = kept ? draft?.baseUnitSnapshot ?? saved?.baseUom?.code : source.baseUom?.code;
    const areaMm2 = kept ? draft?.enteredUomAreaMm2 ?? unit?.areaMm2
      : isSource ? source.enteredUom?.areaMm2 : unit?.areaMm2;
    const isCarton = kept
      ? draft?.enteredUomIsCarton ?? isSavedCarton(unitCode, baseUnit, factor, saved?.packagingSnapshot, unit?.isCarton)
      : isSource
        ? source.enteredUom?.isCarton ?? isSavedCarton(unitCode, baseUnit, factor, source.packagingSnapshot, unit?.isCarton)
        : Boolean(unit?.isCarton);
    const isBase = unitCode === baseUnit;
    const wholeBaseUnits = source.product?.wholeBaseUnits !== false;
    const roundArea = Boolean(wholeBaseUnits && areaMm2 != null && !isBase);
    const allowance = rrLineAllowance(source.approvedQtyBase, otherLinks, wholeBaseUnits, saved?.orderedQtyBase);
    const limit = maxEnteredQtyInGroup(allowance, factor, roundArea, isCarton);
    // A unit change refills what is still open, not the quantity a saved line is allowed to keep.
    const prefill = maxEnteredQty(allowance.remaining, factor, roundArea, isCarton);
    return { limit, prefill, factor, roundArea, isCarton, isBase, wholeBaseUnits, remainingBase: allowance.looseCap, otherLinkedBase, otherLinks, saved, source };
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

  const quantityFor = (line: DraftLineState, context = limitContextFor(line)) => context
    ? normalizePurchaseQuantity(line.enteredQty, {
        ...context,
        cartonUnit: context.isCarton ? unitNameFor(line) : undefined,
      })
    : { enteredQty: parsePurchaseDecimal(line.enteredQty)?.toFixed() ?? '', qtyBase: '0', error: 'Chọn đơn vị đặt có quy đổi.' };

  const pricingFor = (line: DraftLineState) => {
    const context = limitContextFor(line);
    const quantity = quantityFor(line, context);
    return { ...line, qtyBase: quantity.error ? undefined : quantity.qtyBase, priceUnitsPerBase: priceUnitFor(line)?.priceUnitsPerBase };
  };
  const totalAmount = sumLineAmounts(draftLines.map(pricingFor));

  const getLineValidation = (line: DraftLineState, submit = false) => {
    const context = limitContextFor(line);
    const normalized = quantityFor(line, context);
    const parsedQty = parsePurchaseDecimal(normalized.enteredQty);
    const aboveLimit = context && exceedsPurchaseBaseAllowance(
      normalized.qtyBase, context.source.approvedQtyBase ?? '0', context.otherLinks, context.factor,
      context.isCarton, context.saved?.orderedQtyBase,
    );
    const quantityError = context
      ? normalized.error ?? (aboveLimit ? quantityLimitText(context.limit, unitNameFor(line)) : undefined)
      : !parsedQty?.gt(0) ? 'Nhập số lượng lớn hơn 0, tối đa 6 số lẻ.' : undefined;
    const unitPriceError = validateUnitPrice(line.unitPurchasePrice);
    const showQuantity = line.touchedQty || submit;
    const showPrice = line.touchedPrice || submit;
    return {
      qtyError: showQuantity ? quantityError : undefined,
      noteError: validateLineNote(line.note),
      priceError: showPrice ? unitPriceError : undefined,
      amountError: (submitAttempted || submit || showPrice || showQuantity) && !quantityError && !unitPriceError
        ? purchaseLineAmountError(pricingFor(line), line.unitPurchasePrice) : undefined,
      priceUnitError: (submitAttempted || submit || unitOptions.isSuccess) && !priceUnitFor(line)
        ? 'Chọn đơn vị tính giá hiện hành và nhập lại đơn giá.' : undefined,
      orderUnitError: (submitAttempted || submit) && (!unitCodeFor(line) || (rrDetailRes?.data && !context)) ? 'Chọn đơn vị đặt có quy đổi.' : undefined,
      sourceError: (submitAttempted || submit) && (linePositionMap.get(line.localKey) ?? 0) > 1
        ? 'Mỗi dòng đề nghị chỉ có một dòng đơn mua. Xóa dòng thừa và gộp số lượng vào dòng đầu.' : undefined,
    };
  };

  const handlePriceChange = (localKey: string, unitPurchasePrice: string) => {
    setDraftLines((prev) => prev.map((line) => line.localKey === localKey ? {
      ...line, unitPurchasePrice,
      touchedPrice: Boolean(getLineValidation(line).priceError && validateUnitPrice(unitPurchasePrice)),
    } : line));
  };

  const handleQtyChange = (localKey: string, enteredQty: string) => {
    setDraftLines((prev) => prev.map((line) => {
      if (line.localKey !== localKey) return line;
      const next = { ...line, enteredQty };
      return { ...next, touchedQty: Boolean(getLineValidation(line).qtyError && getLineValidation(next, true).qtyError) };
    }));
  };

  const handleQtyBlur = (line: DraftLineState) => {
    const result = quantityFor(line);
    setDraftLines((prev) => prev.map((item) => item.localKey === line.localKey ? {
      ...item, enteredQty: result.error ? item.enteredQty : result.enteredQty,
      touchedQty: Boolean(getLineValidation(line, true).qtyError),
    } : item));
  };

  const handlePriceBlur = (line: DraftLineState) => {
    const value = parsePurchaseDecimal(line.unitPurchasePrice);
    setDraftLines((prev) => prev.map((item) => item.localKey === line.localKey ? {
      ...item, unitPurchasePrice: value?.toFixed() ?? item.unitPurchasePrice, touchedPrice: !value,
    } : item));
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
    let payload = pending.current;
    if (!payload) {
      setSubmitAttempted(true);
      setDraftLines((prev) => prev.map((line) => ({ ...line, touchedQty: true, touchedPrice: true })));
      if (Object.values(validateHeader()).some(Boolean) || purchaseTotalError(totalAmount) ||
        draftLines.some((line) => Object.values(getLineValidation(line, true)).some(Boolean))) {
        submitting.current = false;
        focusFirstFieldError(formRef.current);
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
            enteredQty: quantityFor(line).enteredQty,
            uomCode: unitCodeFor(line),
            priceUnit: line.priceUnit,
            unitPurchasePrice: parsePurchaseDecimal(line.unitPurchasePrice)!.toFixed(),
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
        }),
      };
    }
    pending.current = payload;
    try {
      await update(payload).unwrap();
      pending.current = null;
      message.success('Đã lưu nháp đơn mua. Bạn có thể xác nhận đơn khi thông tin đã đúng.');
      onClose();
    } catch (failure) {
      const unknown = commandResultUncertain(failure);
      setUncertain(unknown);
      if (!unknown) pending.current = null;
      if (isReplenishmentStalePurchaseError(failure)) {
        dispatch(baseApi.util.invalidateTags(['Replenishments']));
        onClose();
        return;
      }
      if (commandConflict(failure)) {
        void refreshOrder(order.id);
        if (order.replenishmentRequestId) void refreshRr();
        message.warning('Đơn mua hoặc hạn mức đề nghị đã thay đổi. Kiểm tra lại số lượng.');
      }
      if (failure instanceof Error) message.error(commandErrorMessage(failure));
    } finally {
      submitting.current = false;
    }
  };

  const locked = isLoading || latest.isFetching || uncertain;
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
            disabled={missingSource || (!uncertain && (unitOptions.isFetching || latest.isFetching))}
            aria-label={uncertain ? 'Thử lại' : 'Lưu'}
            onClick={() => void save()}
          >
            {uncertain ? 'Thử lại' : 'Lưu'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-4" ref={formRef}>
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
        {uncertain && (
          <Alert
            type="warning"
            showIcon
            message="Chưa xác định kết quả lưu. Thử lại cùng yêu cầu trước khi sửa tiếp hoặc đóng form."
          />
        )}
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="po-draft-supplier" className="mb-1 block text-sm">Nhà cung cấp *</label>
              <FieldError error={headerErrors?.supplier}>{(aria) => <Select
                {...aria} id="po-draft-supplier" aria-required="true"
                status={headerErrors?.supplier ? 'error' : undefined}
                className="w-full" loading={suppliers.isFetching} options={options} showSearch optionFilterProp="label"
                disabled={locked} value={values.supplierId || undefined}
                onChange={(supplierId) => setValues({ ...values, supplierId })}
              />}</FieldError>
            </div>
            <div>
              <label htmlFor="po-draft-date" className="mb-1 block text-sm">Ngày dự kiến giao</label>
              <FieldError error={headerErrors?.date}>{(aria) => <DatePicker
                {...aria} id="po-draft-date" minDate={vnToday()}
                status={headerErrors?.date ? 'error' : undefined}
                disabled={locked} value={values.expectedOn} className="w-full"
                onValueChange={(expectedOn) => setValues({ ...values, expectedOn })}
              />}</FieldError>
            </div>
          </div>
          {suppliers.isError && (
            <Alert
              type="warning"
              message="Không tải được danh sách nhà cung cấp. Có thể giữ nhà cung cấp hiện tại hoặc thử lại."
              action={<Button icon={<ReloadOutlined />} onClick={() => void suppliers.refetch()}>Thử lại</Button>}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-text-main m-0">Số lượng, đơn giá &amp; ghi chú từng dòng ({draftLines.length} dòng)</h3>
          <span className="text-sm text-text-secondary tabular-nums">
            Tổng tiền:{' '}
            <strong className="text-brand">
              {formatCurrency(totalAmount, undefined, VND_ONLY)}
            </strong>
            <FieldError error={submitAttempted ? purchaseTotalError(totalAmount) : undefined} />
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
            const unitChoices = unitsFor(line).map((unit) => ({ value: unit.code, label: formatUomLabel(unit, '', lookupName) }));
            if (!unitChoices.some((option) => option.value === unitCode)) {
              unitChoices.unshift({ value: unitCode, label: nameOf(unitCode) || 'Đơn vị trên phiếu đề nghị' });
            }
            const limit = limitFor(line);
            const priceUnit = priceUnitFor(line);
            const priceUnitLabel = formatUomLabel(priceUnit, nameOf(line.priceUnit), lookupName);
            const { qtyError, noteError, priceError, priceUnitError, orderUnitError, sourceError } = getLineValidation(line);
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

                <FieldError error={sourceError} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-sm font-medium text-text-secondary">Đơn vị đặt</div>
                    <FieldError error={orderUnitError}>{(aria) => <Select
                      {...aria}
                      status={orderUnitError ? "error" : undefined}
                      aria-label={`Đơn vị đặt ${line.productLabel}`}
                      className="w-full"
                      value={unitCode}
                      options={unitChoices}
                      loading={unitOptions.isFetching}
                      disabled={locked || !sourceFor(line)}
                      onChange={(value) => handleUnitChange(line, value)}
                    />}</FieldError>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Đơn giá
                    </label>
                    <PriceUnitInput
                      price={line.unitPurchasePrice}
                      priceUnitCode={line.priceUnit || undefined}
                      unitOptions={priceUnitsFor(line).map((unit) => ({ code: unit.code, label: formatUomLabel(unit, '', lookupName) }))}
                      priceAriaLabel={`Đơn giá mua ${line.productLabel}${pos > 1 ? ` (dòng ${pos})` : ''}`}
                      unitAriaLabel={`Tính giá theo ${line.productLabel}`}
                      priceDisabled={locked || !priceUnit}
                      unitDisabled={locked}
                      loading={unitOptions.isFetching}
                      priceError={priceError}
                      unitError={priceUnitError}
                      onPriceBlur={() => handlePriceBlur(line)}
                      onPriceChange={(val) => handlePriceChange(line.localKey, val)}
                      onPriceUnitChange={(priceUnit) =>
                        setDraftLines((prev) =>
                          prev.map((row) =>
                            row.localKey === line.localKey ? { ...row, priceUnit, unitPurchasePrice: '' } : row,
                          ),
                        )
                      }
                    />
                    <FieldError error={getLineValidation(line).amountError} compact />
                    {!priceError && !priceUnitError && (() => {
                      const pricing = pricingFor(line);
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
                    <FieldError error={qtyError}>{(aria) => <Input
                      {...aria}
                      inputMode="decimal"
                      aria-label={qtyAria}
                      aria-describedby={aria["aria-describedby"] ?? (limit ? hintId : undefined)}
                      status={qtyError ? 'error' : undefined}
                      placeholder="Nhập số lượng..."
                      value={line.enteredQty}
                      disabled={locked}
                      onChange={(e) => handleQtyChange(line.localKey, e.target.value)}
                      onBlur={() => handleQtyBlur(line)}
                      className="tabular-nums"
                    />}</FieldError>
                    {!qtyError && limit && (
                      <div id={hintId} className="mt-1 text-sm text-text-secondary">{quantityLimitText(limit, unitName)}</div>
                    )}
                    {!qtyError && (() => {
                      const context = limitContextFor(line);
                      if (!context) return null;
                      const baseLabel = nameOf(context.source.baseUom?.code);
                      const showBaseNote = unitCode !== context.source.baseUom?.code;
                      const note = showBaseNote
                        ? orderedBaseNote(line.enteredQty, context.factor, context.roundArea, context.remainingBase, baseLabel,
                          context.isCarton ? context.factor
                            : context.source.lot?.piecesPerCarton ?? context.source.packagingSnapshot?.baseUnitsPerPackage ?? context.source.fallbackPiecesPerCarton,
                          context.isCarton ? unitName : cartonLabel(context.source, nameOf))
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
                    <FieldError error={noteError}>{(aria) => <Input
                      {...aria}
                      status={noteError ? "error" : undefined}
                      aria-label={noteAria}
                      placeholder="VD: Lô TA2311..."
                      maxLength={MAX_LINE_NOTE_LENGTH}
                      value={line.note}
                      disabled={locked}
                      onChange={(e) => handleNoteChange(line.localKey, e.target.value)}
                    />}</FieldError>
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
