import { commandConflict } from "@shared/lib/commandReceipt";
import { cartonLabel, useUomCatalog } from '@shared/lib/useUnitName';
import { formatViQty, isSavedCarton } from '@shared/lib/unitQuantity';
import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useIsMobile, useRetryableCommand } from '@shared/hooks';
import { baseApi, baseToUnitQty, formatCurrency, vnToday, VND_ONLY } from '@shared/lib';
import {
  CalendarOutlined,
  CheckOutlined,
  CloseOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
  DatePicker,
  Dialog,
  EmptyState,
  Input,
  Select,
  Table,
  TableSkeleton,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { ProductSpecificationCell } from '@shared/components';
import { useCreatePurchaseOrderMutation } from '@features/purchase-orders/api/purchaseOrdersApi';
import { useGetSupplierNamesQuery } from '@features/suppliers/api/suppliersApi';
import {
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
  useLazyGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
} from '@features/replenishments';
import type { ReplenishmentDetail } from '@shared/types/replenishments/replenishment.types';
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
  quantityLimitText,
  rrLineAllowance,
  sumLineAmounts,
  validateLineNote,
  validateUnitPrice,
} from './purchaseOrderLineUtils';
import { formatDayVi } from '@shared/lib/format';
import { CreatePurchaseOrderMobileCards } from './CreatePurchaseOrderMobileCards';
import { PriceUnitInput } from './PriceUnitInput';

export interface CreatePurchaseOrderModalProps {
  open: boolean;
  onClose: () => void;
  replenishmentId?: string;
  initialReplenishment?: ReplenishmentDetail;
  onSuccess?: (newPoId: string) => void;
}

export interface LineRowState {
  rowKey: string;
  rrLineId: string;
  productSku: string;
  productName: string;
  productId: string;
  uomCode: string;
  uomName: string;
  factor: string;
  roundArea: boolean;
  isCarton: boolean;
  sourceUomCode: string;
  sourceUomName: string;
  sourceFactor: string;
  sourceRoundArea: boolean;
  sourceIsCarton: boolean;
  /** QĐ-02: carton size of the RR line (lot, snapshot, else newest lot in use) for the "= X Hộp + Y Viên" note. */
  cartonSize?: string | number;
  /** Raw carton unit code for live catalogue label lookup at render time. */
  cartonUnitCode?: string;
  /** Catalogue name of that carton unit; empty keeps the note in base units. */
  cartonUnit?: string;
  baseUomCode?: string | null;
  baseUomName?: string | null;
  wholeBaseUnits?: boolean;
  approvedQtyBase: string;
  linkedQtyBase: string;
  remainingQtyBase: string;
  /** BR-08 allowance of the RR line against every other live PO line. */
  allowance: ReturnType<typeof rrLineAllowance>;
  approvedSourceQty: string;
  linkedSourceQty: string;
  remainingSourceQty: string;
  enteredQty: string;
  unitPurchasePrice: string;
  priceUnit?: string;
  note: string;
  selected: boolean;
  touchedQty?: boolean;
  touchedPrice?: boolean;
}

// neededOn is stored as local midnight (UTC+7), e.g. 2026-12-09T17:00:00Z for 10/12;
// format it in the store's time zone, not by slicing the UTC string.
const vnDateInput = (value: string) => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
// An RR needed in the past still prefills a valid expected date.
const expectedFromNeeded = (value: string) => { const date = vnDateInput(value); const today = vnToday(); return date < today ? today : date; };

export const CreatePurchaseOrderModal: React.FC<CreatePurchaseOrderModalProps> = (props) =>
  props.open ? <PurchaseOrderSession key={props.replenishmentId ?? props.initialReplenishment?.id ?? "new"} {...props} /> : null;

const PurchaseOrderSession: React.FC<CreatePurchaseOrderModalProps> = ({
  open,
  onClose,
  replenishmentId: initialRrId,
  initialReplenishment,
  onSuccess,
}) => {
  const isCompact = useIsMobile(1023);
  const dispatch = useDispatch();
  const [selectedRrId, setSelectedRrId] = useState<string | undefined>(
    initialRrId || initialReplenishment?.id,
  );
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | undefined>(undefined);
  const [expectedOn, setExpectedOn] = useState(initialReplenishment?.neededOn ? expectedFromNeeded(initialReplenishment.neededOn) : "");
  const [lineRows, setLineRows] = useState<LineRowState[]>([]);
  const formRef = useRef<HTMLDivElement>(null);
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);
  const {run:runStableCommand,uncertain}=useRetryableCommand();
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  // Suppliers list
  const { data: suppliersRes, isLoading: isLoadingSuppliers } = useGetSupplierNamesQuery(undefined, {
    skip: !open,
  });
  const suppliers = suppliersRes?.data || [];

  // Query approved replenishments that still have approved lines not fully ordered yet
  const isRrPreSelected = Boolean(initialRrId || initialReplenishment?.id);
  const { data: approvedRrsRes, isLoading: isLoadingApprovedRrs } = useGetReplenishmentsQuery(
    { status: 'APPROVED', hasRemainingForPo: true, limit: 50 },
    { skip: !open || isRrPreSelected, refetchOnMountOrArgChange: true },
  );

  // Client-side guard: keep only replenishments with remaining un-ordered quantity
  const eligibleRrs = useMemo(() => {
    const items = approvedRrsRes?.data?.items || [];
    return items.filter((rr) => {
      if (rr.hasRemainingForPo !== undefined) return rr.hasRemainingForPo;
      return !rr.hasPurchaseOrder && !rr.poCreated;
    });
  }, [approvedRrsRes]);

  // Query replenishment detail if not provided or when selector changes
  const { currentData: fetchedDetailRes, isLoading: isLoadingDetail } = useGetReplenishmentByIdQuery(
    selectedRrId || '',
    {
      skip: !open || !selectedRrId || selectedRrId === initialReplenishment?.id,
      refetchOnMountOrArgChange: true,
    },
  );

  const [loadCurrentRr, currentRr] = useLazyGetReplenishmentByIdQuery();
  const activeReplenishment: ReplenishmentDetail | null = useMemo(() => {
    if (currentRr.currentData?.data.id === selectedRrId && currentRr.currentData) return currentRr.currentData.data;
    if (selectedRrId === initialReplenishment?.id && initialReplenishment) {
      return initialReplenishment;
    }
    return fetchedDetailRes?.data || null;
  }, [selectedRrId, initialReplenishment, fetchedDetailRes, currentRr.currentData]);

  // Mutation to create Purchase Order
  const [createPurchaseOrder, { isLoading: isSubmitting }] = useCreatePurchaseOrderMutation();
  const unitOptions = useGetReplenishmentOptionsQuery({ mode: 'FILTER', includePriceUnits: true }, { skip: !activeReplenishment });
  const { unitName, lookupName } = useUomCatalog();

  // Update allowances from fresh RR data while keeping typed values for the same request.
  const linksSignature = (activeReplenishment?.purchaseLineLinks ?? [])
    .map((link) => `${link.id}:${link.linkedQtyBase}`)
    .sort()
    .join('|');
  // Unit names are derived at render time via useUomCatalog() so catalogue updates never reset typed line state.
  const sourceKey = activeReplenishment
    ? `${activeReplenishment.id}:${activeReplenishment.version}:${linksSignature}`
    : "";
  const [previousSource, setPreviousSource] = useState("");
  if (previousSource !== sourceKey) {
    const links = activeReplenishment?.purchaseLineLinks || [];
    const rows: LineRowState[] = (activeReplenishment?.lines ?? [])
      .map((line) => {
        const approvedBase = line.approvedQtyBase ?? '0';
        const lineLinks = links.filter((link) => link.replenishmentLineId === line.id);
        const linkedBase = lineLinks.reduce((sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)), new ExactDecimal(0)).toFixed();
        const allowance = rrLineAllowance(line.approvedQtyBase, lineLinks, line.product?.wholeBaseUnits !== false);
        const remainingBase = allowance.remaining;

        const uomCode = line.enteredUom?.code || line.baseUom?.code || '';
        const factor = line.conversionSnapshot || '1';
        const isBase = uomCode === line.baseUom?.code;
        const roundArea = Boolean(line.product?.wholeBaseUnits !== false && line.enteredUom?.areaMm2 != null && !isBase);
        const isCarton = line.enteredUom?.isCarton ??
          isSavedCarton(uomCode, line.baseUom?.code, factor, line.packagingSnapshot);
        const sourceUnitDesc = { code: uomCode, basePerUnit: factor, areaMm2: roundArea ? '1' : null, isCarton, isBase };
        const approvedSourceQty = baseToUnitQty(
          approvedBase,
          sourceUnitDesc,
          line.product?.wholeBaseUnits !== false,
        );
        const linkedSourceQty = baseToUnitQty(
          linkedBase,
          sourceUnitDesc,
          line.product?.wholeBaseUnits !== false,
        );
        const remainingSourceQty = baseToUnitQty(
          remainingBase,
          sourceUnitDesc,
          line.product?.wholeBaseUnits !== false,
        );
        const { exact, packaged } = maxEnteredQty(remainingBase, factor, roundArea, isCarton);
        const prefillQty = isCarton ? packaged : exact;
        const uomName = unitName(uomCode) || 'Đơn vị';

        return {
          rowKey: `${line.id}__1`,
          rrLineId: line.id,
          productSku: line.product?.sku || '—',
          productName: line.product?.name || '—',
          productId: line.product?.id || '',
          uomCode,
          uomName,
          factor,
          roundArea,
          isCarton,
          sourceUomCode: uomCode,
          sourceUomName: uomName,
          sourceFactor: factor,
          sourceRoundArea: roundArea,
          sourceIsCarton: isCarton,
          cartonSize: line.lot?.piecesPerCarton ?? line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined,
          cartonUnitCode: line.packagingSnapshot?.packageUnit ?? line.fallbackPackageUnit ?? undefined,
          baseUomCode: line.baseUom?.code,
          cartonUnit: cartonLabel(line, unitName),
          baseUomName: unitName(line.baseUom?.code),
          wholeBaseUnits: line.product?.wholeBaseUnits,
          approvedQtyBase: approvedBase,
          linkedQtyBase: linkedBase,
          remainingQtyBase: remainingBase,
          allowance,
          approvedSourceQty,
          linkedSourceQty,
          remainingSourceQty,
          enteredQty: prefillQty === '0' ? '' : prefillQty,
          unitPurchasePrice: '',
          note: '',
          selected: remainingBase !== '0',
        };
      })
      .filter((row) => exactOrZero(row.approvedQtyBase).gt(0));

    setPreviousSource(sourceKey);
    const sameRequest = activeReplenishment && previousSource.startsWith(activeReplenishment.id + ':');
    if (!sameRequest) setSubmitAttempted(false);
    const retained = sameRequest ? lineRows.filter(previous => !rows.some(row => row.rrLineId === previous.rrLineId)).map(row => ({
      ...row, remainingQtyBase: '0', remainingSourceQty: '0', allowance: rrLineAllowance('0', [], false),
    })) : [];
    setLineRows(sameRequest ? [...rows.map((row) => {
      const previous = lineRows.find(item => item.rrLineId === row.rrLineId);
      if (!previous) return row;
      return {
        ...row,
        ...(previous.uomCode !== row.sourceUomCode && {
          uomCode: previous.uomCode, uomName: previous.uomName, factor: previous.factor,
          roundArea: previous.roundArea, isCarton: previous.isCarton,
        }),
        enteredQty: previous.enteredQty, unitPurchasePrice: previous.unitPurchasePrice, priceUnit: previous.priceUnit,
        selected: previous.selected, touchedQty: previous.touchedQty, touchedPrice: previous.touchedPrice, note: previous.note,
      };
    }), ...retained] : rows);
    if (activeReplenishment?.neededOn && !expectedOn) {
      setExpectedOn(expectedFromNeeded(activeReplenishment.neededOn));
    }
  }

  const selectedLines = useMemo(() => lineRows.filter((r) => r.selected), [lineRows]);

  const unitsFor = (row: LineRowState) => unitOptions.data?.data?.products?.find((p) => p.id === row.productId)?.units ?? [];

  const optionProductFor = (row: LineRowState) =>
    unitOptions.data?.data?.products?.find((p) => p.id === row.productId);
  const priceUnitsFor = (row: LineRowState) => optionProductFor(row)?.priceUnits ?? [];
  const priceUnitFor = (row: LineRowState) => {
    const units = priceUnitsFor(row);
    const code = row.priceUnit ?? optionProductFor(row)?.defaultPriceUnit;
    return code ? units.find((unit) => unit.code === code) : units[0];
  };

  const limitsFor = (row: LineRowState) => {
    return maxEnteredQtyInGroup(row.allowance, row.factor, row.roundArea, row.isCarton);
  };

  const handleUnitChange = (row: LineRowState, uomCode: string) => {
    const unit = unitsFor(row).find((option) => option.code === uomCode);
    const isSource = uomCode === row.sourceUomCode;
    // The RR unit keeps its snapshot factor, matching the BE (a lot carton may differ from the product default).
    const factor = isSource ? row.sourceFactor : unit?.basePerUnit;
    if (!factor) return;
    const isCarton = isSource ? row.sourceIsCarton : Boolean(unit?.isCarton);
    const roundArea = isSource ? row.sourceRoundArea : Boolean(row.wholeBaseUnits !== false && unit?.areaMm2 != null && uomCode !== row.baseUomCode);
    const { exact, packaged } = maxEnteredQty(row.remainingQtyBase, factor, roundArea, isCarton);
    const enteredQty = (isCarton ? packaged : exact).replace(/^0$/, '');
    const nextUomName = unit ? formatUomLabel(unit, row.sourceUomName, lookupName) : (unitName(uomCode) || row.sourceUomName);
    setLineRows((prev) => prev.map((r) => r.rowKey === row.rowKey ? {
      ...r, uomCode, factor, roundArea, isCarton, enteredQty, uomName: nextUomName,
    } : r));
  };

  const lineUomLabel = (row: LineRowState) => {
    const matched = unitsFor(row).find((unit) => unit.code === row.uomCode);
    return matched
      ? formatUomLabel(matched, unitName(row.uomCode) || 'Đơn vị', lookupName)
      : unitName(row.uomCode) || row.uomName || 'Đơn vị';
  };

  const quantityFor = (row: LineRowState) => normalizePurchaseQuantity(row.enteredQty, {
    ...row,
    isBase: row.uomCode === row.baseUomCode,
    wholeBaseUnits: row.wholeBaseUnits !== false,
    cartonUnit: row.isCarton ? lineUomLabel(row) : undefined,
  });

  const pricingFor = (row: LineRowState) => {
    const quantity = quantityFor(row);
    return {
      enteredQty: row.enteredQty, unitPurchasePrice: row.unitPurchasePrice,
      qtyBase: quantity.error ? undefined : quantity.qtyBase, priceUnitsPerBase: priceUnitFor(row)?.priceUnitsPerBase,
    };
  };

  const getRowValidation = (row: LineRowState, submit = false) => {
    if (!row.selected) return {};
    const showQuantity = row.touchedQty || submit;
    const showPrice = row.touchedPrice || submit;
    const normalized = quantityFor(row);
    const limit = limitsFor(row);
    const aboveLimit = exceedsPurchaseBaseAllowance(
      normalized.qtyBase, row.allowance.remaining, [], row.factor, row.isCarton,
    );
    const quantityError = normalized.error ?? (aboveLimit ? quantityLimitText(limit, lineUomLabel(row)) : undefined);
    const unitPriceError = validateUnitPrice(row.unitPurchasePrice);
    return {
      qtyError: showQuantity ? quantityError : undefined,
      noteError: validateLineNote(row.note),
      priceError: showPrice ? unitPriceError : undefined,
      amountError: (submitAttempted || submit || showPrice || showQuantity) && !quantityError && !unitPriceError
        ? purchaseLineAmountError(pricingFor(row), row.unitPurchasePrice) : undefined,
      priceUnitError: (submitAttempted || submit) && !priceUnitFor(row) ? 'Chọn đơn vị tính giá.' : undefined,
      orderUnitError: (submitAttempted || submit) && (!row.uomCode || !exactOrZero(row.factor).gt(0))
        ? 'Chọn đơn vị đặt có quy đổi.' : undefined,
    };
  };

  const handlePriceChange = (rowKey: string, priceUnit: string, val: string) => {
    setLineRows((prev) => prev.map((row) => row.rowKey === rowKey ? {
      ...row, priceUnit, unitPurchasePrice: val,
      touchedPrice: priceUnit === row.priceUnit && Boolean(getRowValidation(row).priceError && validateUnitPrice(val)),
    } : row));
  };

  const handleQtyChange = (rowKey: string, enteredQty: string) => {
    setLineRows((prev) => prev.map((row) => {
      if (row.rowKey !== rowKey) return row;
      const next = { ...row, enteredQty };
      return { ...next, touchedQty: Boolean(getRowValidation(row).qtyError && getRowValidation(next, true).qtyError) };
    }));
  };

  const handleQtyBlur = (row: LineRowState) => {
    const result = quantityFor(row);
    setLineRows((prev) => prev.map((item) => item.rowKey === row.rowKey ? {
      ...item, enteredQty: result.error ? item.enteredQty : result.enteredQty,
      touchedQty: Boolean(getRowValidation(row, true).qtyError),
    } : item));
  };

  const handlePriceBlur = (row: LineRowState) => {
    const value = parsePurchaseDecimal(row.unitPurchasePrice);
    setLineRows((prev) => prev.map((item) => item.rowKey === row.rowKey ? {
      ...item, unitPurchasePrice: value?.toFixed() ?? item.unitPurchasePrice, touchedPrice: !value,
    } : item));
  };

  const handleNoteChange = (rowKey: string, note: string) => {
    setLineRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, note } : r)));
  };

  const handleRowSelect = (rowKey: string, checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => {
        if (r.rowKey !== rowKey) return r;
        return {
          ...r,
          selected: checked,
          enteredQty: checked && !r.enteredQty ? (limitsFor(r).exact === '0' ? limitsFor(r).packaged : limitsFor(r).exact).replace(/^0$/, '') : r.enteredQty,
        };
      }),
    );
  };

  const handleSelectAll = (checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => (r.remainingQtyBase !== '0' ? { ...r, selected: checked } : r)),
    );
  };

  const totalAmount = sumLineAmounts(selectedLines.map(pricingFor));

  const warehouseId = activeReplenishment?.warehouse?.id;
  const approvalId = activeReplenishment?.latestDecision?.id ||
    activeReplenishment?.approvalHistory?.find((item) => item.decision === 'APPROVE')?.id;

  const validateHeader = () => ({
    source: !selectedRrId ? 'Vui lòng chọn đề nghị nhập hàng đã được phê duyệt.'
      : !activeReplenishment ? 'Chưa tải được đề nghị nhập hàng. Hãy chọn lại hoặc tải lại.'
      : !warehouseId ? 'Không xác định được kho nhập hàng từ phiếu yêu cầu.'
      : !approvalId ? 'Không tìm thấy thông tin phê duyệt của phiếu yêu cầu mua hàng.' : undefined,
    supplier: !selectedSupplierId ? 'Vui lòng chọn nhà cung cấp nhận đơn.' : undefined,
    date: expectedOn && expectedOn < vnToday() ? 'Ngày giao hàng dự kiến không được trước hôm nay.' : undefined,
    selection: !selectedLines.length ? 'Vui lòng chọn ít nhất một mặt hàng để lập đơn mua hàng.'
      : selectedLines.length > 100 ? 'Chỉ chọn tối đa 100 dòng hàng.' : undefined,
  });
  const errors = submitAttempted ? validateHeader() : undefined;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!uncertain) {
      setSubmitAttempted(true);
      const violations = validateHeader();
      setLineRows((prev) => prev.map((row) => ({ ...row, touchedQty: row.selected, touchedPrice: row.selected })));
      if (Object.values(violations).some(Boolean) || purchaseTotalError(totalAmount) ||
        selectedLines.some((line) => Object.values(getRowValidation(line, true)).some(Boolean))) {
        focusFirstFieldError(formRef.current);
        return;
      }
    }

    try {
      const res = await runStableCommand('create-po', () => ({
        warehouseId: warehouseId!,
        supplierId: selectedSupplierId!,
        expectedOn: expectedOn ? new Date(`${expectedOn}T00:00:00.000Z`).toISOString() : undefined,
        creationKey: crypto.randomUUID(),
        lines: selectedLines.map((l) => {
          const trimmedNote = l.note.trim();
          return {
            rrLineId: l.rrLineId,
            approvalId: approvalId!,
            enteredQty: quantityFor(l).enteredQty,
            uomCode: l.uomCode,
            priceUnit: priceUnitFor(l)!.code,
            unitPurchasePrice: parsePurchaseDecimal(l.unitPurchasePrice)!.toFixed(),
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
        }),
      }), async (value) => {
        const response = await createPurchaseOrder(value).unwrap();
        if (!response?.data?.id) throw new Error('Chưa nhận được kết quả tạo đơn mua. Hãy thử lại.');
        return response;
      }) as { message?: string; data: { id: string } };

      if (!active.current) return;
      message.success(res.message || 'Lập đơn mua hàng thành công!');
      onSuccess?.(res.data.id);
      onClose();
    } catch (err: unknown) {
      if (!active.current) return;
      if (isReplenishmentStalePurchaseError(err)) {
        dispatch(baseApi.util.invalidateTags(['Replenishments']));
        onClose();
        return;
      }
      if (commandConflict(err) && selectedRrId) {
        message.warning('Hạn mức đề nghị đã thay đổi. Kiểm tra lại số lượng đặt.');
        void loadCurrentRr(selectedRrId);
      }
      if (err instanceof Error) message.error(err.message);
    }
  };

  const columns: ColumnsType<LineRowState> = [
    {
      title: (
        <div className="flex items-center justify-center">
          <Checkbox
            aria-label="Chọn tất cả mặt hàng"
            disabled={isSubmitting || uncertain}
            checked={lineRows.length > 0 && lineRows.every((r) => r.selected || r.remainingQtyBase === '0')}
            onChange={(e) => handleSelectAll(e.target.checked)}
          />
        </div>
      ),
      key: 'select',
      width: 48,
      align: 'center',
      className: 'align-top',
      render: (_, row) => (
        <div className="flex items-center justify-center pt-2">
          <Checkbox
            aria-label={`Chọn mặt hàng ${row.productSku}`}
            checked={row.selected}
            disabled={isSubmitting || uncertain || (!row.selected && row.remainingQtyBase === '0')}
            onChange={(e) => handleRowSelect(row.rowKey, e.target.checked)}
          />
        </div>
      ),
    },
    {
      title: 'Tên hàng hoá',
      key: 'product',
      width: 260,
      className: 'align-top',
      render: (_, row) => {
        const productOpt = unitOptions.data?.data?.products?.find((p) => p.id === row.productId);
        return (
          <div className="min-w-[220px] py-0.5">
            <ProductSpecificationCell
              sku={row.productSku !== '—' ? row.productSku : productOpt?.sku}
              name={row.productName !== '—' ? row.productName : productOpt?.name}
              productSpec={
                productOpt
                  ? {
                      sku: productOpt.sku,
                      name: productOpt.name,
                      lengthMm: productOpt.lengthMm,
                      widthMm: productOpt.widthMm,
                    }
                  : null
              }
            />
          </div>
        );
      },
    },
    {
      title: 'Số lượng duyệt',
      key: 'approved',
      width: 195,
      align: 'right',
      className: 'align-top',
      render: (_, row) => {
        const fmt = (val: string | number) =>
          formatViQty(val);
        const sourceLabel = unitName(row.sourceUomCode) || 'Đơn vị';
        const baseUnitLabel = unitName(row.baseUomCode);
        const diffUnit = Boolean(row.sourceUomCode !== row.baseUomCode && baseUnitLabel);
        const baseLabel = baseUnitLabel || sourceLabel;
        return (
          <div className="pt-2 space-y-0.5 whitespace-nowrap">
            <div className="text-(length:--font-size-md) font-semibold text-text-main tabular-nums">
              {fmt(row.approvedSourceQty)} {sourceLabel}
            </div>
            {diffUnit && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {fmt(row.approvedQtyBase)} {baseUnitLabel}
              </div>
            )}
            {exactOrZero(row.linkedQtyBase).gt(0) && (
              <div className="pt-1 mt-1 border-t border-border-divider space-y-0.5 text-(length:--font-size-sm) tabular-nums">
                <div className="text-text-secondary">
                  Đã đặt:{' '}
                  {diffUnit
                    ? `${fmt(row.linkedSourceQty)} ${sourceLabel} (${fmt(row.linkedQtyBase)} ${baseUnitLabel})`
                    : `${fmt(row.linkedQtyBase)} ${baseLabel}`}
                </div>
                <div className={row.remainingQtyBase !== '0' ? 'font-semibold text-brand' : 'font-medium text-text-secondary'}>
                  {row.remainingQtyBase !== '0'
                    ? diffUnit
                      ? `Còn lại: ${fmt(row.remainingSourceQty)} ${sourceLabel} (${fmt(row.remainingQtyBase)} ${baseUnitLabel})`
                      : `Còn lại: ${fmt(row.remainingQtyBase)} ${baseLabel}`
                    : 'Đã lập đủ PO'}
                </div>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn vị đặt',
      key: 'uom',
      width: 140,
      className: 'align-top',
      render: (_, row) => {
        const { orderUnitError } = getRowValidation(row);
        const options = unitsFor(row).map((unit) => ({ value: unit.code, label: formatUomLabel(unit, '', lookupName) }));
        if (!options.some((option) => option.value === row.sourceUomCode)) {
          options.unshift({ value: row.sourceUomCode, label: unitName(row.sourceUomCode) || 'Đơn vị' });
        }
        return (
          <div className="min-w-[116px] py-0.5">
            <FieldError error={orderUnitError} compact>{(aria) => <Select
              {...aria}
              status={orderUnitError ? "error" : undefined}
              aria-label={`Đơn vị đặt ${row.productSku}`}
              className="w-full"
              value={row.uomCode}
              options={options}
              loading={unitOptions.isFetching}
              disabled={!row.selected || isSubmitting || uncertain}
              onChange={(value) => handleUnitChange(row, value)}
            />}</FieldError>
          </div>
        );
      },
    },
    {
      title: 'Số lượng đặt mua',
      key: 'orderQty',
      width: 230,
      align: 'right',
      className: 'align-top',
      render: (_, row) => {
        const { qtyError } = getRowValidation(row);
        const limit = limitsFor(row);
        const hintId = `po-quantity-${row.rowKey}`;
        const uomLabel = lineUomLabel(row);
        const baseLabel = unitName(row.baseUomCode);
        const cartonUnitLabel = row.cartonUnitCode ? unitName(row.cartonUnitCode) : row.cartonUnit;
        return (
          <div className="min-w-[200px] py-0.5 text-left">
            <FieldError error={qtyError} compact>{(aria) => <Input
              {...aria}
              aria-label={`Số lượng đặt mua ${row.productSku}`}
              inputMode="decimal"
              aria-describedby={aria["aria-describedby"] ?? hintId}
              status={qtyError ? 'error' : undefined}
              placeholder="Nhập SL..."
              value={row.enteredQty}
              disabled={isSubmitting || uncertain || !row.selected || row.remainingQtyBase === '0'}
              onChange={(e) => handleQtyChange(row.rowKey, e.target.value)}
              onBlur={() => handleQtyBlur(row)}
              className="w-full text-right font-medium tabular-nums"
              suffix={<span className="text-(length:--font-size-sm) text-text-secondary select-none">{uomLabel}</span>}
            />}</FieldError>
            {!qtyError && <div
              id={hintId}
              className={`mt-1 text-(length:--font-size-sm) leading-normal text-right tabular-nums ${qtyError ? 'text-status-danger' : 'text-text-secondary'}`}
            >
              {row.remainingQtyBase === '0'
                ? 'Đã lập đủ PO'
                : quantityLimitText(limit, uomLabel)}
            </div>}
            {!qtyError && row.uomCode !== row.baseUomCode && (() => {
              const note = orderedBaseNote(row.enteredQty, row.factor, row.roundArea, row.remainingQtyBase, baseLabel || row.baseUomCode || '', row.isCarton ? row.factor : row.cartonSize, row.isCarton ? uomLabel : cartonUnitLabel);
              return note && <div className="mt-0.5 text-(length:--font-size-sm) text-status-info tabular-nums text-right leading-normal">{note}</div>;
            })()}
          </div>
        );
      },
    },
    {
      title: 'Đơn giá',
      key: 'unitPurchasePrice',
      width: 250,
      align: 'right',
      className: 'align-top',
      render: (_, row) => {
        const { priceError, priceUnitError, amountError } = getRowValidation(row);
        const priceUnit = priceUnitFor(row);
        const pricing = pricingFor(row);
        const lineAmount = !priceError && row.selected ? formatLineAmount(pricing, row.unitPurchasePrice) : null;
        return (
          <div className="min-w-[230px] py-0.5 text-left">
            <PriceUnitInput
              price={row.unitPurchasePrice}
              priceUnitCode={priceUnit?.code}
              unitOptions={priceUnitsFor(row).map((unit) => ({ code: unit.code, label: formatUomLabel(unit, '', lookupName) }))}
              priceAriaLabel={`Đơn giá mua ${row.productSku}`}
              unitAriaLabel={`Tính giá theo ${row.productSku}`}
              priceDisabled={!row.selected || !priceUnit || isSubmitting || uncertain}
              unitDisabled={!row.selected || isSubmitting || uncertain}
              loading={unitOptions.isFetching}
              priceError={priceError}
              unitError={priceUnitError}
              compactErrors
              onPriceBlur={() => handlePriceBlur(row)}
              onPriceChange={(val) => {
                if (priceUnit) handlePriceChange(row.rowKey, priceUnit.code, val);
              }}
              onPriceUnitChange={(value) => handlePriceChange(row.rowKey, value, '')}
            />
            <FieldError error={amountError} compact />
            {!priceError && lineAmount !== null && (
                <div className="text-(length:--font-size-sm) text-text-secondary mt-1 tabular-nums text-right">
                  {formatPricingQuantity(pricing)} {formatUomLabel(priceUnit, '', lookupName)} × {row.unitPurchasePrice}{' '}
                  = <strong className="font-semibold text-text-main">{lineAmount} VNĐ</strong>
                </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'note',
      width: 230,
      className: 'align-top',
      render: (_, row) => {
        const { noteError } = getRowValidation(row);
        return (
          <div className="min-w-[190px] py-0.5">
            <FieldError error={noteError} compact>{(aria) => <Input
              {...aria}
              aria-label={`Ghi chú ${row.productSku}`}
              status={noteError ? 'error' : undefined}
              value={row.note}
              maxLength={MAX_LINE_NOTE_LENGTH}
              placeholder="VD: Lô TA2311..."
              disabled={isSubmitting || uncertain || !row.selected || row.remainingQtyBase === '0'}
              onChange={(e) => handleNoteChange(row.rowKey, e.target.value)}
            />}</FieldError>
          </div>
        );
      },
    },
  ];

  const approvedRrOptions = useMemo(() => {
    return eligibleRrs.map((rr) => ({
      value: rr.id,
      label: `${rr.documentNo}, ${rr.warehouse?.name || 'Kho nhận'}, Ngày cần: ${
        rr.neededOn ? formatDayVi(rr.neededOn) : '—'
      } (${rr.lineCount} mặt hàng${rr.hasPurchaseOrder ? ', đã có PO' : ''})`,
    }));
  }, [eligibleRrs]);

  const supplierField = (
    <div>
      <label className="text-xs font-semibold text-text-main mb-2 flex items-center gap-2">
        <ShopOutlined className="text-text-secondary" />
        <span>Nhà cung cấp</span>
        <span className="text-status-danger">*</span>
      </label>
      <FieldError error={errors?.supplier}>{(aria) => <Select
        {...aria}
        disabled={isSubmitting || uncertain}
        status={errors?.supplier ? "error" : undefined}
        placeholder="Chọn nhà cung cấp nhận đơn..."
        aria-label="Nhà cung cấp"
        value={selectedSupplierId}
        onChange={(val) => {
          setSelectedSupplierId(val);
        }}
        options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        loading={isLoadingSuppliers}
        className="w-full"
        showSearch
        filterOption={(input, option) =>
          (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
        }
      />}</FieldError>
    </div>
  );

  const expectedOnField = (
    <div>
      <label htmlFor="po-expected-on" className="text-xs font-semibold text-text-main mb-2 flex items-center gap-2">
        <CalendarOutlined className="text-text-secondary" />
        <span>Ngày giao hàng dự kiến</span>
      </label>
      <FieldError error={errors?.date}>{(aria) => <DatePicker
        {...aria}
        disabled={isSubmitting || uncertain}
        status={errors?.date ? "error" : undefined}
        id="po-expected-on"
        value={expectedOn}
        minDate={vnToday()}
        onValueChange={setExpectedOn}
        className="w-full"
      />}</FieldError>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={()=>{if(!uncertain)onClose();}}
      title="Tạo đơn mua hàng"
      icon={<ShoppingCartOutlined className="text-brand text-lg" />}
      width={1280}
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border-divider">
          <div className="text-xs text-text-secondary flex flex-wrap items-center gap-2">
            {activeReplenishment ? <span>Đã chọn: <strong className="text-text-main font-semibold">{selectedLines.length}</strong> dòng</span> : <span>Chọn đề nghị nhập hàng để lập đơn.</span>}
            {selectedLines.length > 0 && (
              <>
                <span className="text-border-divider">|</span>
                <span>
                  Tổng tiền:{' '}
                  <strong className="text-brand font-semibold tabular-nums">
                    {formatCurrency(totalAmount, undefined, VND_ONLY)}
                  </strong>
                  <FieldError error={submitAttempted ? purchaseTotalError(totalAmount) : undefined} />
                </span>
              </>
            )}
          </div>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isSubmitting || uncertain} variant="outline" className="w-full sm:w-auto">
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={uncertain ? <ReloadOutlined /> : <CheckOutlined />}
              onClick={handleSubmit}
              loading={isSubmitting}
              disabled={!uncertain && (isLoadingDetail || currentRr.isFetching || unitOptions.isFetching)}
              className="w-full sm:w-auto font-semibold shadow-xs px-5"
            >
              {uncertain ? 'Thử lại' : 'Tạo đơn'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-2" ref={formRef}>
        {uncertain&&<Alert type="warning" showIcon message="Chưa rõ kết quả tạo đơn mua. Thử lại để giữ nguyên yêu cầu trước."/>}


        {/* 1. Thông tin chung */}
        <div className="bg-bg-app rounded-xl border border-border-divider p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
            <FileTextOutlined className="text-brand" />
            <span>Thông tin chung</span>
          </div>

          {!isRrPreSelected ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-6">
                <label className="block text-xs font-semibold text-text-main mb-2">
                  Đề nghị nhập hàng <span className="text-status-danger">*</span>
                </label>
                <FieldError error={errors?.source}>{(aria) => <Select
                  {...aria}
                  status={errors?.source ? "error" : undefined}
                  aria-label="Đề nghị nhập hàng"
                  placeholder="Chọn đề nghị nhập hàng đã duyệt..."
                  disabled={isSubmitting || uncertain}
                  value={selectedRrId}
                  onChange={(val) => {
                    setSelectedRrId(val);
                            }}
                  options={approvedRrOptions}
                  loading={isLoadingApprovedRrs}
                  className="w-full"
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                />}</FieldError>
                <div className="text-(length:--font-size-sm) text-text-secondary mt-2 flex items-center gap-1">
                  <InfoCircleOutlined className="text-text-secondary" />
                  <span>Chỉ hiển thị các đề nghị đã được duyệt và còn số lượng chưa lập đơn mua.</span>
                </div>
                {eligibleRrs.length === 0 && !isLoadingApprovedRrs && (
                  <div className="text-(length:--font-size-sm) text-text-main mt-2 bg-status-warning-light p-3 rounded-md border border-status-warning-border">
                    Hiện không có đề nghị nhập hàng nào đã duyệt còn số lượng cần lập đơn.
                  </div>
                )}
              </div>

              <div className="lg:col-span-3">{supplierField}</div>

              <div className="lg:col-span-3">{expectedOnField}</div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-3 py-2 bg-bg-card rounded-md border border-border-divider text-xs">
                <div>
                  <span className="text-text-secondary block mb-0.5">Theo đề nghị nhập hàng:</span>
                  <span className="font-mono font-bold text-brand text-sm">
                    {activeReplenishment?.documentNo || initialReplenishment?.documentNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-text-secondary block mb-0.5">Kho nhập hàng:</span>
                  <span className="font-semibold text-text-main">
                    {activeReplenishment?.warehouse?.name || initialReplenishment?.warehouse?.name || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-text-secondary block mb-0.5">Hạn cần hàng:</span>
                  <span className="font-medium text-text-main">
                    {activeReplenishment?.neededOn
                      ? formatDayVi(activeReplenishment.neededOn)
                      : '—'}
                  </span>
                </div>
              </div>

              <FieldError error={errors?.source} />
              {/* Supplier & Delivery Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {supplierField}
                {expectedOnField}
              </div>
            </>
          )}
        </div>

        {/* Loading detail */}
        {isLoadingDetail && (
          <TableSkeleton
            rows={4}
            columns={6}
            ariaLabel="Đang tải dữ liệu chi tiết phiếu yêu cầu mua hàng"
          />
        )}

        {/* Before a request is chosen, say what will appear here instead of an empty area (25/11/2026). */}
        {!activeReplenishment && !isLoadingDetail && (
          <EmptyState variant="simple" description="Chọn một đề nghị nhập hàng đã duyệt ở trên để hiện các dòng hàng, số lượng và đơn giá cần đặt." />
        )}

        <FieldError error={errors?.selection} />
        {/* 2. Chi tiết hàng hóa đề nghị mua */}
        {activeReplenishment && !isLoadingDetail && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text-main">
                  Danh mục hàng hóa đề nghị mua
                </span>
                <Tag color="blue" className="text-xs font-medium font-mono">
                  {lineRows.length} dòng
                </Tag>
              </div>
              <div className="text-xs text-text-secondary">
                Đã chọn <strong className="text-brand font-semibold">{selectedLines.length}</strong> / {lineRows.length} dòng
              </div>
            </div>

            {unitOptions.isError && (
              <Alert
                type="warning"
                message="Không tải được đơn vị đặt và đơn vị tính giá. Thử lại để nhập đơn giá."
                action={<Button onClick={() => void unitOptions.refetch()}>Thử lại</Button>}
              />
            )}
            {lineRows.length > 0 ? (
              isCompact ? (
                <CreatePurchaseOrderMobileCards
                  lineRows={lineRows}
                  isSubmitting={isSubmitting}
                  uncertain={uncertain}
                  unitOptionsFetching={unitOptions.isFetching}
                  optionProductFor={optionProductFor}
                  unitsFor={unitsFor}
                  priceUnitsFor={priceUnitsFor}
                  priceUnitFor={priceUnitFor}
                  limitsFor={limitsFor}
                  pricingFor={pricingFor}
                  getRowValidation={getRowValidation}
                  onSelectAll={handleSelectAll}
                  onRowSelect={handleRowSelect}
                  onUnitChange={handleUnitChange}
                  onQtyChange={handleQtyChange}
                  onQtyBlur={handleQtyBlur}
                  onPriceChange={handlePriceChange}
                  onPriceBlur={handlePriceBlur}
                  onNoteChange={handleNoteChange}
                />
              ) : (
                <div className="border border-border-divider rounded-xl overflow-hidden shadow-2xs bg-bg-card visible-table-scroll po-lines-table">
                  <Table
                    columns={columns}
                    dataSource={lineRows}
                    rowKey="rowKey"
                    pagination={false}
                    size="small"
                    scroll={{ x: 1220 }}
                    rowClassName={(row) => (!row.selected ? 'opacity-60 bg-bg-app' : '')}
                    className="w-full"
                  />
                </div>
              )
            ) : (
              <EmptyState
                description="Đề nghị này không còn mặt hàng nào cần lập đơn mua."
              />
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
};

export default CreatePurchaseOrderModal;
