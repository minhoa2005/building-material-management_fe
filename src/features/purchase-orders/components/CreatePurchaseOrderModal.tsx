import { formatViQty } from '@shared/lib/unitQuantity';
import { ExactDecimal, exactOrZero } from '@shared/lib/exactDecimal';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRetryableCommand } from '@shared/hooks';
import { baseToUnitQty, formatCurrency, normalizeQuantity, vnToday, VND_ONLY } from '@shared/lib';
import {
  CalendarOutlined,
  CheckOutlined,
  CloseOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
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
import { ProductSpecificationCell } from '@shared/components';
import { useCreatePurchaseOrderMutation } from '@features/purchase-orders/api/purchaseOrdersApi';
import { useGetSupplierNamesQuery } from '@features/suppliers/api/suppliersApi';
import {
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
} from '@features/replenishments';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';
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
  quantityLimitText,
  rrLineAllowance,
  sumLineAmounts,
  validateLineNote,
  validateUnitPrice,
} from './purchaseOrderLineUtils';
import { formatDayVi } from '@shared/lib/format';
import { PriceUnitInput } from './PriceUnitInput';

export interface CreatePurchaseOrderModalProps {
  open: boolean;
  onClose: () => void;
  replenishmentId?: string;
  initialReplenishment?: ReplenishmentDetail;
  onSuccess?: (newPoId: string) => void;
}

interface LineRowState {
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
  const [selectedRrId, setSelectedRrId] = useState<string | undefined>(
    initialRrId || initialReplenishment?.id,
  );
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | undefined>(undefined);
  const [expectedOn, setExpectedOn] = useState(initialReplenishment?.neededOn ? expectedFromNeeded(initialReplenishment.neededOn) : "");
  const [lineRows, setLineRows] = useState<LineRowState[]>([]);
  const [formError, setFormError] = useState<string>('');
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

  const activeReplenishment: ReplenishmentDetail | null = useMemo(() => {
    if (selectedRrId === initialReplenishment?.id && initialReplenishment) {
      return initialReplenishment;
    }
    return fetchedDetailRes?.data || null;
  }, [selectedRrId, initialReplenishment, fetchedDetailRes]);

  // Mutation to create Purchase Order
  const [createPurchaseOrder, { isLoading: isSubmitting }] = useCreatePurchaseOrderMutation();
  const unitOptions = useGetReplenishmentOptionsQuery({ mode: 'FILTER', includePriceUnits: true }, { skip: !activeReplenishment });

  // User-editable rows reset only when the source RR, version, or linked PO quantities change.
  const linksSignature = (activeReplenishment?.purchaseLineLinks ?? [])
    .map((link) => `${link.id}:${link.linkedQtyBase}`)
    .sort()
    .join('|');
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
        const isCarton = Boolean(line.enteredUom?.isCarton);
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
        const uomName = formatUomLabel(
          line.enteredUom?.name || line.enteredUom?.code ? line.enteredUom : line.baseUom,
          'Đơn vị',
        );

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
          baseUomCode: line.baseUom?.code,
          baseUomName: formatUomLabel(line.baseUom),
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
    setSubmitAttempted(false);
    setLineRows(rows);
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
    const unit = unitsFor(row).find((option) => option.code === row.uomCode);
    const isCarton = Boolean(unit ? unit.isCarton : row.isCarton);
    return maxEnteredQtyInGroup(row.allowance, row.factor, row.roundArea, isCarton);
  };

  const handleUnitChange = (row: LineRowState, uomCode: string) => {
    const unit = unitsFor(row).find((option) => option.code === uomCode);
    const isSource = uomCode === row.sourceUomCode;
    // The RR unit keeps its snapshot factor, matching the BE (a lot carton may differ from the product default).
    const factor = isSource ? row.sourceFactor : unit?.basePerUnit;
    if (!factor) return;
    const isCarton = Boolean(unit ? unit.isCarton : isSource ? row.sourceIsCarton : false);
    const roundArea = isSource ? row.sourceRoundArea : Boolean(row.wholeBaseUnits !== false && unit?.areaMm2 != null && uomCode !== row.baseUomCode);
    const { exact, packaged } = maxEnteredQty(row.remainingQtyBase, factor, roundArea, isCarton);
    const enteredQty = (isCarton ? packaged : exact).replace(/^0$/, '');
    const nextUomName = unit ? formatUomLabel(unit, row.sourceUomName) : row.sourceUomName;
    setLineRows((prev) => prev.map((r) => r.rowKey === row.rowKey ? {
      ...r, uomCode, factor, roundArea, isCarton, enteredQty, uomName: nextUomName,
    } : r));
  };

  const getRowValidation = (row: LineRowState) => {
    const noteError = row.selected ? validateLineNote(row.note) : undefined;
    if (!row.selected) return { qtyError: undefined, noteError: undefined, priceError: undefined };
    const priceError = row.touchedPrice || submitAttempted ? validateUnitPrice(row.unitPurchasePrice) : undefined;

    const unit = unitsFor(row).find((option) => option.code === row.uomCode);
    const isCarton = Boolean(unit ? unit.isCarton : row.isCarton);
    const isBase = row.uomCode === row.baseUomCode;
    const isWhole = isCarton || (isBase && row.wholeBaseUnits !== false);
    const parsedQty = parsePurchaseDecimal(row.enteredQty);
    const showInvalidQty = Boolean(row.touchedQty || submitAttempted);
    const limit = limitsFor(row);

    let qtyError: string | undefined;
    if (!parsedQty?.gt(0)) {
      if (showInvalidQty) {
        qtyError = 'Số lượng phải lớn hơn 0 (tối đa 6 chữ số thập phân)';
      }
    } else if (isWhole && !parsedQty.isInteger()) {
      qtyError = isCarton ? 'Số thùng phải là số nguyên' : 'Số lượng theo đơn vị gốc phải là số nguyên';
    } else if (exceedsQuantityLimit(parsedQty, limit)) {
      qtyError = quantityLimitText(limit, row.uomName);
    } else {
      const normalized = normalizeQuantity(row.enteredQty, {
        basePerUnit: row.factor, isCarton, isBase, areaMm2: row.roundArea ? '1' : null,
      }, row.wholeBaseUnits !== false);
      if (normalized.error) {
        qtyError = normalized.error;
      } else if (row.roundArea && exactOrZero(normalized.qtyBase).gt(row.allowance.looseCap)) {
        qtyError = quantityLimitText(limit, row.uomName);
      }
    }
    return { qtyError, noteError, priceError };
  };

  const handlePriceChange = (rowKey: string, priceUnit: string, val: string) => {
    setLineRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, priceUnit, unitPurchasePrice: val, touchedPrice: true } : r)),
    );
  };

  const handleQtyChange = (rowKey: string, val: string) => {
    setLineRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, enteredQty: val, touchedQty: true } : r)),
    );
  };

  const handleQtyBlur = (row: LineRowState) => {
    if (!row.enteredQty.trim()) return;
    const unit = unitsFor(row).find((option) => option.code === row.uomCode);
    const isCarton = Boolean(unit ? unit.isCarton : row.isCarton);
    const isBase = row.uomCode === row.baseUomCode;
    const norm = normalizeQuantity(
      row.enteredQty,
      {
        code: row.uomCode,
        basePerUnit: row.factor,
        isCarton,
        areaMm2: row.roundArea ? '1' : null,
        isBase,
      },
      row.wholeBaseUnits !== false,
    );
    if (!norm.error && norm.enteredQty && norm.enteredQty !== row.enteredQty) {
      setLineRows((prev) =>
        prev.map((r) => (r.rowKey === row.rowKey ? { ...r, enteredQty: norm.enteredQty, touchedQty: true } : r)),
      );
    }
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

  const totalAmount = sumLineAmounts(selectedLines.map((row) => ({
    ...row, priceUnitsPerBase: priceUnitFor(row)?.priceUnitsPerBase,
  })));

  const handleSubmit = async () => {
    setFormError('');
    setSubmitAttempted(true);

    if (!selectedRrId || !activeReplenishment) {
      setFormError('Vui lòng chọn phiếu yêu cầu mua hàng đã được phê duyệt.');
      return;
    }

    if (!selectedSupplierId) {
      setFormError('Vui lòng chọn nhà cung cấp nhận đơn.');
      return;
    }

    if (selectedLines.length === 0) {
      setFormError('Vui lòng chọn ít nhất một mặt hàng để lập đơn mua hàng.');
      return;
    }

    let hasQtyError = false;
    let hasNoteError = false;
    let hasExceededLimit = false;
    let hasPriceError = false;
    let wholeUnitError: string | undefined;

    for (const line of selectedLines) {
      if (!priceUnitFor(line) || validateUnitPrice(line.unitPurchasePrice)) hasPriceError = true;
      const parsed = parsePurchaseDecimal(line.enteredQty);
      if (!parsed?.gt(0)) {
        hasQtyError = true;
      }
      if (validateLineNote(line.note)) {
        hasNoteError = true;
      }
      const { qtyError } = getRowValidation(line);
      if (qtyError) {
        if (qtyError.startsWith('Tối đa')) {
          hasExceededLimit = true;
        } else if (!wholeUnitError) {
          wholeUnitError = qtyError;
        }
        hasQtyError = true;
      }
    }

    if (hasNoteError) {
      setFormError(`Ghi chú dòng tối đa ${MAX_LINE_NOTE_LENGTH} ký tự.`);
      return;
    }

    if (hasPriceError) {
      setFormError('Vui lòng nhập đơn giá mua cho các mặt hàng đã chọn.');
      return;
    }

    if (hasQtyError || hasExceededLimit) {
      setFormError(
        hasExceededLimit
          ? 'Số lượng đặt mua vượt giới hạn của một hoặc nhiều dòng.'
          : wholeUnitError || 'Vui lòng kiểm tra lại số lượng đặt mua của các mặt hàng đã chọn.',
      );
      return;
    }

    const warehouseId = activeReplenishment.warehouse?.id;
    if (!warehouseId) {
      setFormError('Không xác định được kho nhập hàng từ phiếu yêu cầu.');
      return;
    }

    const approvalId =
      activeReplenishment.latestDecision?.id ||
      activeReplenishment.approvalHistory?.find((a) => a.decision === 'APPROVE')?.id;

    if (!approvalId) {
      setFormError('Không tìm thấy thông tin phê duyệt của phiếu yêu cầu mua hàng.');
      return;
    }

    if (expectedOn && expectedOn < vnToday()) {
      setFormError('Ngày giao hàng dự kiến không được trước hôm nay.');
      return;
    }

    try {
      const creationKey = `po-${activeReplenishment.id}-${selectedSupplierId}-${Date.now()}`;
      const res = await runStableCommand('create-po', {
        warehouseId,
        supplierId: selectedSupplierId,
        expectedOn: expectedOn ? new Date(`${expectedOn}T00:00:00.000Z`).toISOString() : undefined,
        creationKey,
        lines: selectedLines.map((l) => {
          const trimmedNote = l.note.trim();
          const unit = unitsFor(l).find((option) => option.code === l.uomCode);
          const isCarton = Boolean(unit ? unit.isCarton : l.isCarton);
          const isBase = l.uomCode === l.baseUomCode;
          const norm = l.roundArea
            ? normalizeQuantity(
                l.enteredQty,
                { code: l.uomCode, basePerUnit: l.factor, isCarton, areaMm2: '1', isBase },
                l.wholeBaseUnits !== false,
              )
            : null;
          return {
            rrLineId: l.rrLineId,
            approvalId,
            enteredQty: norm && !norm.error ? norm.enteredQty : l.enteredQty.trim(),
            uomCode: l.uomCode,
            priceUnit: priceUnitFor(l)!.code,
            unitPurchasePrice: l.unitPurchasePrice.trim(),
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
        }),
      }, value=>createPurchaseOrder(value).unwrap()) as {message?:string;data:{id:string}};

      if (!active.current) return;
      message.success(res.message || 'Lập đơn mua hàng thành công!');
      onSuccess?.(res.data.id);
      onClose();
    } catch (err: unknown) {
      if (!active.current) return;
      const errorMsg =
        (err as { data?: { message?: string } })?.data?.message ||
        (err as { message?: string })?.message ||
        'Không thể lập đơn mua hàng. Vui lòng kiểm tra lại dữ liệu và thử lại.';
      setFormError(errorMsg);
    }
  };

  const columns: ColumnsType<LineRowState> = [
    {
      title: (
        <div className="flex items-center justify-center">
          <Checkbox
            aria-label="Chọn tất cả mặt hàng"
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
            disabled={row.remainingQtyBase === '0'}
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
        const diffUnit = Boolean(row.sourceUomCode !== row.baseUomCode && row.baseUomName);
        const baseLabel = row.baseUomName || row.sourceUomName;
        return (
          <div className="pt-2 space-y-0.5 whitespace-nowrap">
            <div className="text-(length:--font-size-md) font-semibold text-text-main tabular-nums">
              {fmt(row.approvedSourceQty)} {row.sourceUomName}
            </div>
            {diffUnit && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {fmt(row.approvedQtyBase)} {row.baseUomName}
              </div>
            )}
            {exactOrZero(row.linkedQtyBase).gt(0) && (
              <div className="pt-1 mt-1 border-t border-border-divider space-y-0.5 text-(length:--font-size-sm) tabular-nums">
                <div className="text-text-secondary">
                  Đã đặt:{' '}
                  {diffUnit
                    ? `${fmt(row.linkedSourceQty)} ${row.sourceUomName} (${fmt(row.linkedQtyBase)} ${row.baseUomName})`
                    : `${fmt(row.linkedQtyBase)} ${baseLabel}`}
                </div>
                <div className={row.remainingQtyBase !== '0' ? 'font-semibold text-brand' : 'font-medium text-text-secondary'}>
                  {row.remainingQtyBase !== '0'
                    ? diffUnit
                      ? `Còn lại: ${fmt(row.remainingSourceQty)} ${row.sourceUomName} (${fmt(row.remainingQtyBase)} ${row.baseUomName})`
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
        const options = unitsFor(row).map((unit) => ({ value: unit.code, label: formatUomLabel(unit) }));
        if (!options.some((option) => option.value === row.sourceUomCode)) {
          options.unshift({ value: row.sourceUomCode, label: row.sourceUomName });
        }
        return (
          <div className="min-w-[116px] py-0.5">
            <Select
              aria-label={`Đơn vị đặt ${row.productSku}`}
              className="w-full"
              value={row.uomCode}
              options={options}
              loading={unitOptions.isFetching}
              disabled={!row.selected || isSubmitting || uncertain}
              onChange={(value) => handleUnitChange(row, value)}
            />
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
        return (
          <div className="min-w-[200px] py-0.5 text-left">
            <Input
              aria-label={`Số lượng đặt mua ${row.productSku}`}
              type="number"
              min={0.000001}
              max={ExactDecimal.max(limit.exact, limit.packaged).toFixed()}
              aria-invalid={Boolean(qtyError)}
              aria-describedby={hintId}
              status={qtyError ? 'error' : undefined}
              step="any"
              placeholder="Nhập SL..."
              value={row.enteredQty}
              disabled={!row.selected || row.remainingQtyBase === '0'}
              onChange={(e) => handleQtyChange(row.rowKey, e.target.value)}
              onBlur={() => handleQtyBlur(row)}
              className="w-full text-right font-medium tabular-nums"
              suffix={<span className="text-(length:--font-size-sm) text-text-secondary select-none">{row.uomName}</span>}
            />
            <div
              id={hintId}
              className={`mt-1 text-(length:--font-size-sm) leading-normal text-right tabular-nums ${qtyError ? 'text-status-danger' : 'text-text-secondary'}`}
            >
              {row.remainingQtyBase === '0'
                ? 'Đã lập đủ PO'
                : qtyError ?? quantityLimitText(limit, row.uomName)}
            </div>
            {!qtyError && row.uomCode !== row.baseUomCode && (() => {
              const note = orderedBaseNote(row.enteredQty, row.factor, row.roundArea, row.remainingQtyBase, row.baseUomName || row.baseUomCode || '');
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
        const { priceError } = getRowValidation(row);
        const priceUnit = priceUnitFor(row);
        const pricing = { ...row, priceUnitsPerBase: priceUnit?.priceUnitsPerBase };
        const lineAmount = !priceError && row.selected ? formatLineAmount(pricing, row.unitPurchasePrice) : null;
        return (
          <div className="min-w-[230px] py-0.5 text-left">
            <PriceUnitInput
              price={row.unitPurchasePrice}
              priceUnitCode={priceUnit?.code}
              unitOptions={priceUnitsFor(row).map((unit) => ({ code: unit.code, label: formatUomLabel(unit) }))}
              priceAriaLabel={`Đơn giá mua ${row.productSku}`}
              unitAriaLabel={`Tính giá theo ${row.productSku}`}
              priceDisabled={!row.selected || !priceUnit || isSubmitting || uncertain}
              unitDisabled={!row.selected || isSubmitting || uncertain}
              loading={unitOptions.isFetching}
              priceStatus={priceError ? 'error' : undefined}
              onPriceChange={(val) => {
                if (priceUnit) handlePriceChange(row.rowKey, priceUnit.code, val);
              }}
              onPriceUnitChange={(value) => handlePriceChange(row.rowKey, value, '')}
            />
            {priceError ? (
              <div className="text-(length:--font-size-sm) text-status-danger mt-1 leading-normal text-right">{priceError}</div>
            ) : (
              lineAmount !== null && (
                <div className="text-(length:--font-size-sm) text-text-secondary mt-1 tabular-nums text-right">
                  {formatPricingQuantity(pricing)} {formatUomLabel(priceUnit)} × {row.unitPurchasePrice}{' '}
                  = <strong className="font-semibold text-text-main">{lineAmount} VNĐ</strong>
                </div>
              )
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
            <Input
              aria-label={`Ghi chú ${row.productSku}`}
              status={noteError ? 'error' : undefined}
              value={row.note}
              maxLength={MAX_LINE_NOTE_LENGTH}
              placeholder="VD: Lô TA2311..."
              disabled={!row.selected || row.remainingQtyBase === '0'}
              onChange={(e) => handleNoteChange(row.rowKey, e.target.value)}
            />
            {noteError && <div className="text-(length:--font-size-sm) text-status-danger mt-1 leading-normal">{noteError}</div>}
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
      <Select
        placeholder="Chọn nhà cung cấp nhận đơn..."
        aria-label="Nhà cung cấp"
        value={selectedSupplierId}
        onChange={(val) => {
          setSelectedSupplierId(val);
          setFormError('');
        }}
        options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        loading={isLoadingSuppliers}
        className="w-full"
        showSearch
        filterOption={(input, option) =>
          (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
        }
      />
    </div>
  );

  const expectedOnField = (
    <div>
      <label htmlFor="po-expected-on" className="text-xs font-semibold text-text-main mb-2 flex items-center gap-2">
        <CalendarOutlined className="text-text-secondary" />
        <span>Ngày giao hàng dự kiến</span>
      </label>
      <Input
        id="po-expected-on"
        type="date"
        value={expectedOn}
        min={vnToday()}
        onChange={(e) => setExpectedOn(e.target.value)}
        className="w-full"
      />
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
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-border-divider">
          <div className="text-xs text-text-secondary flex items-center gap-2">
            {activeReplenishment ? <span>Đã chọn: <strong className="text-text-main font-semibold">{selectedLines.length}</strong> dòng</span> : <span>Chọn đề nghị nhập hàng để lập đơn.</span>}
            {selectedLines.length > 0 && (
              <>
                <span className="text-border-divider">|</span>
                <span>
                  Tổng tiền:{' '}
                  <strong className="text-brand font-semibold tabular-nums">
                    {formatCurrency(totalAmount, undefined, VND_ONLY)}
                  </strong>
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button leftIcon={<CloseOutlined />} onClick={onClose} disabled={isSubmitting} variant="outline">
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={uncertain ? <ReloadOutlined /> : <CheckOutlined />}
              onClick={handleSubmit}
              loading={isSubmitting}
              disabled={!uncertain && (!selectedSupplierId || selectedLines.length === 0 || selectedLines.some((row) => !priceUnitFor(row)))}
              className="font-semibold shadow-xs px-5"
            >
              {uncertain ? 'Thử lại' : 'Tạo đơn'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-2">
        {uncertain&&<Alert type="warning" showIcon message="Chưa rõ kết quả tạo đơn mua. Thử lại để giữ nguyên yêu cầu trước."/>}
        {formError && (
          <Alert
            type="error"
            message={formError}
            icon={<WarningOutlined />}
            showIcon
            className="rounded-md"
          />
        )}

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
                <Select
                  aria-label="Đề nghị nhập hàng"
                  placeholder="Chọn đề nghị nhập hàng đã duyệt..."
                  disabled={isSubmitting || uncertain}
                  value={selectedRrId}
                  onChange={(val) => {
                    setSelectedRrId(val);
                    setFormError('');
                  }}
                  options={approvedRrOptions}
                  loading={isLoadingApprovedRrs}
                  className="w-full"
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                />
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

        {/* 2. Chi tiết hàng hóa đề nghị mua */}
        {activeReplenishment && !isLoadingDetail && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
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
