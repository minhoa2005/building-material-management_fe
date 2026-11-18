import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRetryableCommand } from '@shared/hooks';
import { vnToday } from '@shared/lib';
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
import { useCreatePurchaseOrderMutation } from '@features/purchase-orders/api/purchaseOrdersApi';
import { useGetSupplierNamesQuery } from '@features/suppliers/api/suppliersApi';
import {
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
} from '@features/replenishments';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';
import {
  capToApprovedEntered,
  exceedsQuantityLimit,
  formatLineAmount,
  formatUomLabel,
  MAX_LINE_NOTE_LENGTH,
  maxEnteredQty,
  orderedBaseNote,
  parseDecimalToScaled,
  quantityLimitText,
  sumLineAmounts,
  validateLineNote,
  validateUnitPrice,
} from './purchaseOrderLineUtils';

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
  sourceUomCode: string;
  sourceUomName: string;
  sourceFactor: string;
  sourceRoundArea: boolean;
  baseUomCode?: string | null;
  baseUomName?: string | null;
  wholeBaseUnits?: boolean;
  approvedQtyBase: number;
  remainingQtyBase: number;
  approvedEnteredQty: number;
  enteredQty: string;
  unitPurchasePrice: string;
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

  // Query approved replenishments that have not had a PO created yet
  const isRrPreSelected = Boolean(initialRrId || initialReplenishment?.id);
  const { data: approvedRrsRes, isLoading: isLoadingApprovedRrs } = useGetReplenishmentsQuery(
    { status: 'APPROVED', hasPurchaseOrder: false, limit: 50 },
    { skip: !open || isRrPreSelected },
  );

  // Client-side guard: filter out any replenishments that already have a PO created
  const eligibleRrs = useMemo(() => {
    const items = approvedRrsRes?.data?.items || [];
    return items.filter((rr) => !rr.hasPurchaseOrder && !rr.poCreated);
  }, [approvedRrsRes]);

  // Query replenishment detail if not provided or when selector changes
  const { currentData: fetchedDetailRes, isLoading: isLoadingDetail } = useGetReplenishmentByIdQuery(
    selectedRrId || '',
    {
      skip: !open || !selectedRrId || selectedRrId === initialReplenishment?.id,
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
  const unitOptions = useGetReplenishmentOptionsQuery({ mode: 'FILTER' }, { skip: !activeReplenishment });

  // User-editable rows reset only for a different source/version, not for a cache object refresh.
  const sourceKey = activeReplenishment ? `${activeReplenishment.id}:${activeReplenishment.version}` : "";
  const [previousSource, setPreviousSource] = useState("");
  if (previousSource !== sourceKey) {
    const links = activeReplenishment?.purchaseLineLinks || [];
    const rows: LineRowState[] = (activeReplenishment?.lines ?? [])
      .map((line) => {
        const approvedBase = Number(line.approvedQtyBase || 0);
        const linkedBase = links
          .filter((link) => link.replenishmentLineId === line.id)
          .reduce((sum, link) => sum + Number(link.linkedQtyBase || 0), 0);
        const remainingBase = Math.max(0, approvedBase - linkedBase);

        const conv = Number(line.conversionSnapshot || '1') || 1;
        // Prefer the amount the approver entered; dividing the rounded-up pieces would drift (28 pieces ≠ 10 m²).
        // Older approvals have no entered amount; an approval in full equals what was requested.
        const approvedEntered = line.approvedEnteredQty != null
          ? Number(line.approvedEnteredQty)
          : Number(line.qtyBase) === approvedBase
            ? Number(line.enteredQty)
            : conv > 0 ? approvedBase / conv : approvedBase;
        const roundedApprovedEntered = Math.round(approvedEntered * 1_000_000) / 1_000_000;

        const uomCode = line.enteredUom?.code || line.baseUom?.code || '';
        const factor = line.conversionSnapshot || '1';
        const roundArea = Boolean(line.product?.wholeBaseUnits && line.enteredUom?.areaMm2 != null && uomCode !== line.baseUom?.code);
        const { exact, packaged } = maxEnteredQty(remainingBase, factor, roundArea);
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
          sourceUomCode: uomCode,
          sourceUomName: uomName,
          sourceFactor: factor,
          sourceRoundArea: roundArea,
          baseUomCode: line.baseUom?.code,
          baseUomName: formatUomLabel(line.baseUom),
          wholeBaseUnits: line.product?.wholeBaseUnits,
          approvedQtyBase: approvedBase,
          remainingQtyBase: remainingBase,
          approvedEnteredQty: roundedApprovedEntered,
          // Nothing ordered yet: suggest the approved amount itself, not pieces converted back (4 m² ≠ 12 pieces / 0.36).
          enteredQty: String((linkedBase === 0 && roundedApprovedEntered) || exact || packaged || ''),
          unitPurchasePrice: '',
          note: '',
          selected: remainingBase > 0,
        };
      })
      .filter((row) => row.approvedQtyBase > 0);

    setPreviousSource(sourceKey);
    setSubmitAttempted(false);
    setLineRows(rows);
    if (activeReplenishment?.neededOn && !expectedOn) {
      setExpectedOn(expectedFromNeeded(activeReplenishment.neededOn));
    }
  }

  const selectedLines = useMemo(() => lineRows.filter((r) => r.selected), [lineRows]);

  const limitsFor = (row: LineRowState) => {
    const limit = maxEnteredQty(row.remainingQtyBase, row.factor, row.roundArea);
    return row.uomCode === row.sourceUomCode ? capToApprovedEntered(limit, row.approvedEnteredQty) : limit;
  };

  const unitsFor = (row: LineRowState) => unitOptions.data?.data?.products?.find((p) => p.id === row.productId)?.units ?? [];

  const handleUnitChange = (row: LineRowState, uomCode: string) => {
    const unit = unitsFor(row).find((option) => option.code === uomCode);
    const isSource = uomCode === row.sourceUomCode;
    const factor = isSource ? row.sourceFactor : unit?.basePerUnit;
    if (!factor) return;
    const roundArea = isSource ? row.sourceRoundArea : Boolean(row.wholeBaseUnits && unit?.areaMm2 != null && uomCode !== row.baseUomCode);
    const base = maxEnteredQty(row.remainingQtyBase, factor, roundArea);
    const { exact, packaged } = isSource ? capToApprovedEntered(base, row.approvedEnteredQty) : base;
    const enteredQty = String((unit?.isCarton ? packaged : exact) || '');
    const nextUomName = unit ? formatUomLabel(unit, row.sourceUomName) : row.sourceUomName;
    setLineRows((prev) => prev.map((r) => r.rowKey === row.rowKey ? {
      ...r, uomCode, factor, roundArea, enteredQty, uomName: nextUomName,
    } : r));
  };

  const getRowValidation = (row: LineRowState) => {
    const noteError = row.selected ? validateLineNote(row.note) : undefined;
    if (!row.selected) return { qtyError: undefined, noteError: undefined, priceError: undefined };
    const priceError = row.touchedPrice || submitAttempted ? validateUnitPrice(row.unitPurchasePrice) : undefined;

    const parsedQty = parseDecimalToScaled(row.enteredQty);
    const showInvalidQty = Boolean(row.touchedQty || submitAttempted);

    let qtyError: string | undefined;
    if (parsedQty === null || parsedQty <= 0n) {
      if (showInvalidQty) {
        qtyError = 'Số lượng phải lớn hơn 0 (tối đa 6 chữ số thập phân)';
      }
    } else if (exceedsQuantityLimit(parsedQty, limitsFor(row))) {
      qtyError = quantityLimitText(limitsFor(row), row.uomName);
    }
    return { qtyError, noteError, priceError };
  };

  const handlePriceChange = (rowKey: string, val: string) => {
    setLineRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, unitPurchasePrice: val, touchedPrice: true } : r)),
    );
  };

  const handleQtyChange = (rowKey: string, val: string) => {
    setLineRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, enteredQty: val, touchedQty: true } : r)),
    );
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
          enteredQty: checked && !r.enteredQty ? String(limitsFor(r).exact || limitsFor(r).packaged || '') : r.enteredQty,
        };
      }),
    );
  };

  const handleSelectAll = (checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => (r.remainingQtyBase > 0 ? { ...r, selected: checked } : r)),
    );
  };

  const totalAmount = sumLineAmounts(selectedLines);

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

    for (const line of selectedLines) {
      if (validateUnitPrice(line.unitPurchasePrice)) hasPriceError = true;
      const parsed = parseDecimalToScaled(line.enteredQty);
      if (parsed === null || parsed <= 0n) {
        hasQtyError = true;
      }
      if (validateLineNote(line.note)) {
        hasNoteError = true;
      }
      if (parsed !== null && exceedsQuantityLimit(parsed, limitsFor(line))) {
        hasExceededLimit = true;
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
          : 'Vui lòng kiểm tra lại số lượng đặt mua của các mặt hàng đã chọn.',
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
          return {
            rrLineId: l.rrLineId,
            approvalId,
            enteredQty: l.enteredQty.trim(),
            uomCode: l.uomCode,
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
            checked={lineRows.length > 0 && lineRows.every((r) => r.selected || r.remainingQtyBase <= 0)}
            onChange={(e) => handleSelectAll(e.target.checked)}
          />
        </div>
      ),
      key: 'select',
      width: 48,
      fixed: 'left',
      align: 'center',
      className: 'align-top',
      render: (_, row) => (
        <div className="flex items-center justify-center pt-2">
          <Checkbox
            aria-label={`Chọn mặt hàng ${row.productSku}`}
            checked={row.selected}
            disabled={row.remainingQtyBase <= 0}
            onChange={(e) => handleRowSelect(row.rowKey, e.target.checked)}
          />
        </div>
      ),
    },
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 240,
      fixed: 'left',
      className: 'align-top',
      render: (_, row) => (
        <div className="min-w-[210px] space-y-0.5 py-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-text-main text-(length:--font-size-md) break-words">
              {row.productSku}
            </span>
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary line-clamp-2 leading-normal font-normal" title={row.productName}>
            {row.productName}
          </div>
        </div>
      ),
    },
    {
      title: 'Số lượng duyệt',
      key: 'approved',
      width: 120,
      align: 'right',
      className: 'align-top',
      render: (_, row) => (
        <div className="pt-2 whitespace-nowrap">
          <span className="text-(length:--font-size-md) font-semibold text-text-main tabular-nums">
            {row.approvedEnteredQty.toLocaleString('vi-VN', { maximumFractionDigits: 6 })} {row.sourceUomName}
          </span>
        </div>
      ),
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
              max={Math.max(limit.exact, limit.packaged)}
              aria-invalid={Boolean(qtyError)}
              aria-describedby={hintId}
              status={qtyError ? 'error' : undefined}
              step="any"
              placeholder="Nhập SL..."
              value={row.enteredQty}
              disabled={!row.selected || row.remainingQtyBase <= 0}
              onChange={(e) => handleQtyChange(row.rowKey, e.target.value)}
              className="w-full text-right font-medium tabular-nums"
              suffix={<span className="text-(length:--font-size-sm) text-text-secondary select-none">{row.uomName}</span>}
            />
            <div
              id={hintId}
              className={`mt-1 text-(length:--font-size-sm) leading-normal text-right tabular-nums ${qtyError ? 'text-status-danger' : 'text-text-secondary'}`}
            >
              {qtyError ?? quantityLimitText(limit, row.uomName)}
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
      title: 'Đơn giá (VND)',
      key: 'unitPurchasePrice',
      width: 210,
      align: 'right',
      className: 'align-top',
      render: (_, row) => {
        const { priceError } = getRowValidation(row);
        const lineAmount = !priceError && row.selected ? formatLineAmount(row.enteredQty, row.unitPurchasePrice) : null;
        return (
          <div className="min-w-[180px] py-0.5 text-left">
            <Input
              aria-label={`Đơn giá mua ${row.productSku}`}
              inputMode="decimal"
              placeholder="Nhập giá..."
              status={priceError ? 'error' : undefined}
              value={row.unitPurchasePrice.replace(/^(\d+)/, (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','))}
              disabled={!row.selected || row.remainingQtyBase <= 0}
              onChange={(e) => handlePriceChange(row.rowKey, e.target.value.replace(/,/g, ''))}
              suffix={<span className="text-(length:--font-size-sm) text-text-secondary select-none">/{row.uomName}</span>}
              className="w-full text-right font-medium tabular-nums"
            />
            {priceError ? (
              <div className="text-(length:--font-size-sm) text-status-danger mt-1 leading-normal text-right">{priceError}</div>
            ) : (
              lineAmount !== null && (
                <div className="text-(length:--font-size-sm) text-text-secondary mt-1 tabular-nums text-right">
                  Thành tiền: <strong className="font-semibold text-text-main">{lineAmount} ₫</strong>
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
              disabled={!row.selected || row.remainingQtyBase <= 0}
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
      label: `${rr.documentNo} · ${rr.warehouse?.name || 'Kho nhận'} · Ngày cần: ${
        rr.neededOn ? new Date(rr.neededOn).toLocaleDateString('vi-VN') : '—'
      } (${rr.lineCount} mặt hàng)`,
    }));
  }, [eligibleRrs]);

  const supplierField = (
    <div>
      <label className="text-xs font-semibold text-text-main mb-1.5 flex items-center gap-1.5">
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
      <label htmlFor="po-expected-on" className="text-xs font-semibold text-text-main mb-1.5 flex items-center gap-1.5">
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
            <span>Đã chọn: <strong className="text-text-main font-semibold">{selectedLines.length}</strong> dòng</span>
            {selectedLines.length > 0 && (
              <>
                <span className="text-border-divider">|</span>
                <span>
                  Tổng tiền:{' '}
                  <strong className="text-brand font-semibold tabular-nums">
                    {Number(totalAmount).toLocaleString('vi-VN')} VND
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
              disabled={!selectedSupplierId || selectedLines.length === 0}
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
            className="rounded-lg"
          />
        )}

        {/* 1. Thông tin chung */}
        <div className="bg-bg-app rounded-xl border border-border-divider p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-main uppercase tracking-wider">
            <FileTextOutlined className="text-brand" />
            <span>Thông tin chung</span>
          </div>

          {!isRrPreSelected ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-6">
                <label className="block text-xs font-semibold text-text-main mb-1.5">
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
                <div className="text-xs text-text-secondary mt-1.5 flex items-center gap-1">
                  <InfoCircleOutlined className="text-text-secondary" />
                  <span>Chỉ hiển thị các đề nghị đã được duyệt và chưa lập đơn mua hàng.</span>
                </div>
                {eligibleRrs.length === 0 && !isLoadingApprovedRrs && (
                  <div className="text-xs text-status-warning mt-2 bg-status-warning-light p-2.5 rounded-lg border border-status-warning-border">
                    Hiện không có đề nghị nhập hàng nào đã duyệt và chưa lập đơn.
                  </div>
                )}
              </div>

              <div className="lg:col-span-3">{supplierField}</div>

              <div className="lg:col-span-3">{expectedOnField}</div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-3 py-2 bg-bg-card rounded-lg border border-border-divider text-xs">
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
                      ? new Date(activeReplenishment.neededOn).toLocaleDateString('vi-VN')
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

        {/* 2. Chi tiết hàng hóa đề nghị mua */}
        {activeReplenishment && !isLoadingDetail && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text-main uppercase tracking-wider">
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
                message="Không tải được danh sách đơn vị đặt. Có thể dùng đơn vị trên phiếu đề nghị hoặc thử lại."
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
