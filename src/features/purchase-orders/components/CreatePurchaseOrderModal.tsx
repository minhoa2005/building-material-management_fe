import React, { useEffect, useMemo, useState } from 'react';
import { useRetryableCommand } from '@shared/hooks';
import {
  CalendarOutlined,
  DeleteOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  PlusOutlined,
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
  Spin,
  Table,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCreatePurchaseOrderMutation } from '@features/purchase-orders/api/purchaseOrdersApi';
import { useGetSupplierNamesQuery } from '@features/suppliers/api/suppliersApi';
import {
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
} from '@features/replenishments/api/replenishmentsApi';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';
import {
  formatScaledDecimal,
  MAX_LINE_NOTE_LENGTH,
  parseDecimalToScaled,
  suggestRemainingQtyForSplit,
  sumScaledQuantitiesByGroup,
  validateLineNote,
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
  lineNo: number;
  productSku: string;
  productName: string;
  uomName: string;
  conversionSnapshot: string;
  approvedQtyBase: number;
  linkedQtyBase: number;
  remainingQtyBase: number;
  approvedEnteredQty: number;
  linkedEnteredQty: number;
  remainingEnteredQty: number;
  enteredQty: string;
  note: string;
  selected: boolean;
  touchedQty?: boolean;
}

export const CreatePurchaseOrderModal: React.FC<CreatePurchaseOrderModalProps> = ({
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
  const [expectedOn, setExpectedOn] = useState<string>('');
  const [lineRows, setLineRows] = useState<LineRowState[]>([]);
  const [formError, setFormError] = useState<string>('');
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);
  const {run:runStableCommand,uncertain}=useRetryableCommand();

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
  const { data: fetchedDetailRes, isLoading: isLoadingDetail } = useGetReplenishmentByIdQuery(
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

  // Reset or initialize when modal opens or initial props change
  useEffect(() => {
    if (open) {
      const targetId = initialRrId || initialReplenishment?.id;
      setSelectedRrId(targetId);
      setSelectedSupplierId(undefined);
      setFormError('');
      setSubmitAttempted(false);
      if (initialReplenishment?.neededOn) {
        setExpectedOn(initialReplenishment.neededOn.split('T')[0]);
      } else {
        setExpectedOn('');
      }
    }
  }, [open, initialRrId, initialReplenishment]);

  // When active replenishment loads, populate line rows
  useEffect(() => {
    if (!activeReplenishment) {
      setLineRows([]);
      return;
    }

    if (activeReplenishment.neededOn && !expectedOn) {
      setExpectedOn(activeReplenishment.neededOn.split('T')[0]);
    }

    const links = activeReplenishment.purchaseLineLinks || [];
    const rows: LineRowState[] = activeReplenishment.lines
      .map((line) => {
        const approvedBase = Number(line.approvedQtyBase || 0);
        const linkedBase = links
          .filter((link) => link.replenishmentLineId === line.id)
          .reduce((sum, link) => sum + Number(link.linkedQtyBase || 0), 0);
        const remainingBase = Math.max(0, approvedBase - linkedBase);

        const conv = Number(line.conversionSnapshot || '1') || 1;
        const approvedEntered = conv > 0 ? approvedBase / conv : approvedBase;
        const roundedApprovedEntered = Math.round(approvedEntered * 1000) / 1000;

        const linkedEntered = conv > 0 ? linkedBase / conv : linkedBase;
        const roundedLinkedEntered = Math.round(linkedEntered * 1000) / 1000;

        const remainingEntered = conv > 0 ? remainingBase / conv : remainingBase;
        const roundedRemainingEntered = Math.round(remainingEntered * 1000) / 1000;

        const uomName =
          line.enteredUom?.name ||
          line.enteredUom?.code ||
          line.baseUom?.name ||
          line.baseUom?.code ||
          'Đơn vị';

        return {
          rowKey: `${line.id}__1`,
          rrLineId: line.id,
          lineNo: line.lineNo,
          productSku: line.product?.sku || '—',
          productName: line.product?.name || '—',
          uomName,
          conversionSnapshot: line.conversionSnapshot || '1',
          approvedQtyBase: approvedBase,
          linkedQtyBase: linkedBase,
          remainingQtyBase: remainingBase,
          approvedEnteredQty: roundedApprovedEntered,
          linkedEnteredQty: roundedLinkedEntered,
          remainingEnteredQty: roundedRemainingEntered,
          enteredQty: String(roundedRemainingEntered > 0 ? roundedRemainingEntered : ''),
          note: '',
          selected: roundedRemainingEntered > 0,
        };
      })
      .filter((row) => row.approvedQtyBase > 0);

    setSubmitAttempted(false);
    setLineRows(rows);
  }, [activeReplenishment]);

  const selectedLines = useMemo(() => lineRows.filter((r) => r.selected), [lineRows]);

  const groupMetaByRrLine = useMemo(() => {
    const selectedTotals = sumScaledQuantitiesByGroup(
      selectedLines,
      (r) => r.rrLineId,
      (r) => r.enteredQty,
    );
    const counts = new Map<string, number>();
    const limits = new Map<string, bigint | null>();
    const uoms = new Map<string, string>();
    const remainingNumbers = new Map<string, number>();

    for (const row of lineRows) {
      counts.set(row.rrLineId, (counts.get(row.rrLineId) ?? 0) + 1);
      if (!limits.has(row.rrLineId)) {
        limits.set(row.rrLineId, parseDecimalToScaled(row.remainingEnteredQty));
        uoms.set(row.rrLineId, row.uomName);
        remainingNumbers.set(row.rrLineId, row.remainingEnteredQty);
      }
    }

    const result = new Map<
      string,
      {
        count: number;
        totalScaled: bigint;
        limitScaled: bigint | null;
        exceedsLimit: boolean;
        uomName: string;
        remainingEnteredQty: number;
      }
    >();
    for (const [rrLineId, count] of counts.entries()) {
      const totalScaled = selectedTotals.get(rrLineId)?.totalScaled ?? 0n;
      const limitScaled = limits.get(rrLineId) ?? null;
      result.set(rrLineId, {
        count,
        totalScaled,
        limitScaled,
        exceedsLimit: limitScaled !== null && totalScaled > limitScaled,
        uomName: uoms.get(rrLineId) ?? 'Đơn vị',
        remainingEnteredQty: remainingNumbers.get(rrLineId) ?? 0,
      });
    }
    return result;
  }, [lineRows, selectedLines]);

  const rowPositionMap = useMemo(() => {
    const seen = new Map<string, number>();
    const positions = new Map<string, number>();
    for (const row of lineRows) {
      const next = (seen.get(row.rrLineId) ?? 0) + 1;
      seen.set(row.rrLineId, next);
      positions.set(row.rowKey, next);
    }
    return positions;
  }, [lineRows]);

  const getRowValidation = (row: LineRowState) => {
    const noteError = row.selected ? validateLineNote(row.note) : undefined;
    if (!row.selected) return { qtyError: undefined, noteError: undefined };

    const groupMeta = groupMetaByRrLine.get(row.rrLineId);
    const parsedQty = parseDecimalToScaled(row.enteredQty);
    const showInvalidQty = Boolean(row.touchedQty || submitAttempted);

    let qtyError: string | undefined;
    if (parsedQty === null || parsedQty <= 0n) {
      if (showInvalidQty) {
        qtyError = 'Số lượng phải lớn hơn 0 (tối đa 6 chữ số thập phân)';
      }
    } else if (groupMeta?.exceedsLimit && groupMeta.limitScaled !== null) {
      const limitStr = formatScaledDecimal(groupMeta.limitScaled);
      if (groupMeta.count > 1) {
        qtyError = `Tổng các dòng cùng yêu cầu (${formatScaledDecimal(groupMeta.totalScaled)}) vượt phần còn lại (${limitStr} ${row.uomName})`;
      } else {
        qtyError = `Tối đa ${limitStr} ${row.uomName}`;
      }
    }
    return { qtyError, noteError };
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
          enteredQty: checked && !r.enteredQty ? String(r.remainingEnteredQty) : r.enteredQty,
        };
      }),
    );
  };

  const handleSplitRow = (targetRow: LineRowState) => {
    const groupMeta = groupMetaByRrLine.get(targetRow.rrLineId);
    const suggestedQty = suggestRemainingQtyForSplit(
      groupMeta?.totalScaled ?? 0n,
      groupMeta?.limitScaled ?? null,
    );
    const newRowKey = `${targetRow.rrLineId}__split_${crypto.randomUUID()}`;
    setLineRows((prev) => {
      let insertIndex = -1;
      for (let i = 0; i < prev.length; i += 1) {
        if (prev[i].rrLineId === targetRow.rrLineId) insertIndex = i;
      }
      if (insertIndex < 0) return prev;
      const cloned: LineRowState = {
        ...targetRow,
        rowKey: newRowKey,
        enteredQty: suggestedQty,
        note: '',
        selected: targetRow.remainingEnteredQty > 0,
        touchedQty: false,
      };
      const next = [...prev];
      next.splice(insertIndex + 1, 0, cloned);
      return next;
    });
  };

  const handleRemoveSplitRow = (rowKey: string) => {
    setLineRows((prev) => {
      const target = prev.find((r) => r.rowKey === rowKey);
      if (!target) return prev;
      const sameGroupCount = prev.filter((r) => r.rrLineId === target.rrLineId).length;
      if (sameGroupCount <= 1) return prev;
      return prev.filter((r) => r.rowKey !== rowKey);
    });
  };

  const handleSelectAll = (checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => (r.remainingEnteredQty > 0 ? { ...r, selected: checked } : r)),
    );
  };

  const totalOrderedScaled = useMemo(() => {
    let total = 0n;
    for (const row of selectedLines) {
      const scaled = parseDecimalToScaled(row.enteredQty);
      if (scaled && scaled > 0n) total += scaled;
    }
    return total;
  }, [selectedLines]);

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
    let hasExceededGroup = false;

    for (const line of selectedLines) {
      const parsed = parseDecimalToScaled(line.enteredQty);
      if (parsed === null || parsed <= 0n) {
        hasQtyError = true;
      }
      if (validateLineNote(line.note)) {
        hasNoteError = true;
      }
      const groupMeta = groupMetaByRrLine.get(line.rrLineId);
      if (groupMeta?.exceedsLimit) {
        hasExceededGroup = true;
      }
    }

    if (hasNoteError) {
      setFormError(`Ghi chú dòng tối đa ${MAX_LINE_NOTE_LENGTH} ký tự.`);
      return;
    }

    if (hasQtyError || hasExceededGroup) {
      setFormError(
        hasExceededGroup
          ? 'Tổng số lượng của các dòng cùng yêu cầu vượt quá phần còn lại được phép đặt.'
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
            ...(trimmedNote ? { note: trimmedNote } : {}),
          };
        }),
      }, value=>createPurchaseOrder(value).unwrap()) as {message?:string;data:{id:string}};

      message.success(res.message || 'Lập đơn mua hàng thành công!');
      onSuccess?.(res.data.id);
      onClose();
    } catch (err: unknown) {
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
            checked={lineRows.length > 0 && lineRows.every((r) => r.selected || r.remainingEnteredQty <= 0)}
            onChange={(e) => handleSelectAll(e.target.checked)}
          />
        </div>
      ),
      key: 'select',
      width: 44,
      align: 'center',
      render: (_, row) => {
        const pos = rowPositionMap.get(row.rowKey) ?? 1;
        return (
          <div className="flex items-center justify-center">
            <Checkbox
              aria-label={pos > 1 ? `Chọn mặt hàng ${row.productSku} (dòng ${pos})` : `Chọn mặt hàng ${row.productSku}`}
              checked={row.selected}
              disabled={row.remainingEnteredQty <= 0}
              onChange={(e) => handleRowSelect(row.rowKey, e.target.checked)}
            />
          </div>
        );
      },
    },
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 210,
      render: (_, row) => {
        const pos = rowPositionMap.get(row.rowKey) ?? 1;
        const groupCount = groupMetaByRrLine.get(row.rrLineId)?.count ?? 1;
        return (
          <div className="space-y-0.5 py-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-semibold text-text-main text-xs tracking-tight">
                {row.productSku}
              </span>
              {groupCount > 1 && (
                <Tag color={pos > 1 ? 'blue' : 'default'} className="text-xs m-0">
                  Dòng {pos}/{groupCount}
                </Tag>
              )}
            </div>
            <div className="text-xs text-text-secondary line-clamp-1 font-normal" title={row.productName}>
              {row.productName}
            </div>
          </div>
        );
      },
    },
    {
      title: 'ĐVT',
      key: 'uom',
      width: 68,
      align: 'center',
      render: (_, row) => (
        <span className="text-xs text-text-secondary font-medium">
          {row.uomName}
        </span>
      ),
    },
    {
      title: 'Số lượng duyệt',
      key: 'approved',
      width: 96,
      align: 'right',
      render: (_, row) => (
        <span className="text-xs font-semibold text-text-main tabular-nums">
          {row.approvedEnteredQty.toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Đã đặt mua',
      key: 'linked',
      width: 88,
      align: 'right',
      render: (_, row) => (
        <span className="text-xs text-text-muted tabular-nums">
          {row.linkedEnteredQty > 0 ? row.linkedEnteredQty.toLocaleString('vi-VN') : '0'}
        </span>
      ),
    },
    {
      title: 'Còn được đặt',
      key: 'remaining',
      width: 112,
      align: 'right',
      render: (_, row) => {
        const groupMeta = groupMetaByRrLine.get(row.rrLineId);
        return (
          <div className="space-y-1">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold tabular-nums ${
                row.remainingEnteredQty > 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-neutral-100 text-neutral-400'
              }`}
            >
              {row.remainingEnteredQty.toLocaleString('vi-VN')}
            </span>
            {groupMeta && groupMeta.count > 1 && (
              <div
                className={`text-xs tabular-nums ${
                  groupMeta.exceedsLimit ? 'text-rose-600 font-medium' : 'text-text-secondary'
                }`}
              >
                Tổng: {formatScaledDecimal(groupMeta.totalScaled)}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Số lượng đặt mua',
      key: 'orderQty',
      width: 170,
      render: (_, row) => {
        const pos = rowPositionMap.get(row.rowKey) ?? 1;
        const { qtyError } = getRowValidation(row);
        return (
          <div className="py-1">
            <Input
              aria-label={
                pos > 1
                  ? `Số lượng đặt mua ${row.productSku} (dòng ${pos})`
                  : `Số lượng đặt mua ${row.productSku}`
              }
              type="number"
              min={0.000001}
              max={row.remainingEnteredQty}
              step="any"
              placeholder="Nhập SL..."
              value={row.enteredQty}
              disabled={!row.selected || row.remainingEnteredQty <= 0}
              onChange={(e) => handleQtyChange(row.rowKey, e.target.value)}
              className={`w-full text-right font-medium tabular-nums ${qtyError ? 'border-rose-500! focus:border-rose-500!' : ''}`}
              suffix={<span className="text-xs text-text-muted select-none">{row.uomName}</span>}
            />
            {qtyError && (
              <div className="text-xs text-rose-600 mt-1 leading-tight">
                <span>{qtyError}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'note',
      width: 190,
      render: (_, row) => {
        const pos = rowPositionMap.get(row.rowKey) ?? 1;
        const { noteError } = getRowValidation(row);
        return (
          <div className="py-1">
            <Input
              aria-label={pos > 1 ? `Ghi chú ${row.productSku} (dòng ${pos})` : `Ghi chú ${row.productSku}`}
              value={row.note}
              maxLength={MAX_LINE_NOTE_LENGTH}
              placeholder="VD: Lô TA2311..."
              disabled={!row.selected || row.remainingEnteredQty <= 0}
              onChange={(e) => handleNoteChange(row.rowKey, e.target.value)}
              className={noteError ? 'border-rose-500! focus:border-rose-500!' : ''}
            />
            {noteError && <div className="text-xs text-rose-600 mt-1 leading-tight">{noteError}</div>}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 112,
      align: 'center',
      render: (_, row) => {
        const pos = rowPositionMap.get(row.rowKey) ?? 1;
        if (pos === 1) {
          return (
            <Button
              size="small"
              variant="outline"
              icon={<PlusOutlined />}
              disabled={row.remainingEnteredQty <= 0}
              aria-label={`Tách dòng ${row.productSku}`}
              onClick={() => handleSplitRow(row)}
            >
              Tách dòng
            </Button>
          );
        }
        return (
          <Button
            size="small"
            variant="danger-outline"
            icon={<DeleteOutlined />}
            aria-label={`Xóa dòng ${row.productSku} (dòng ${pos})`}
            onClick={() => handleRemoveSplitRow(row.rowKey)}
          >
            Xóa dòng
          </Button>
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

  return (
    <Dialog
      open={open}
      onClose={()=>{if(!uncertain)onClose();}}
      title="Tạo đơn mua hàng"
      icon={<ShoppingCartOutlined className="text-brand text-lg" />}
      width={1140}
      footer={
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-border-divider">
          <div className="text-xs text-text-secondary flex items-center gap-2">
            <span>Đã chọn: <strong className="text-text-main font-semibold">{selectedLines.length}</strong> dòng</span>
            {selectedLines.length > 0 && totalOrderedScaled > 0n && (
              <>
                <span className="text-border-divider">|</span>
                <span>
                  Tổng số lượng đặt mua:{' '}
                  <strong className="text-brand font-semibold tabular-nums">
                    {formatScaledDecimal(totalOrderedScaled)}
                  </strong>
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={onClose} disabled={isSubmitting} variant="outline">
              Hủy bỏ
            </Button>
            <Button
              type="primary"
              onClick={handleSubmit}
              loading={isSubmitting}
              disabled={!selectedSupplierId || selectedLines.length === 0}
              className="font-semibold shadow-xs px-5"
            >
              Tạo đơn mua hàng
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 py-2">
        {uncertain&&<Alert type="warning" showIcon message="Chưa rõ kết quả lần tạo PO. Thử lại để nhận đúng kết quả lần gửi trước."/>}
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
        <div className="bg-bg-app rounded-xl border border-border-divider p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-main uppercase tracking-wider">
            <FileTextOutlined className="text-brand" />
            <span>Thông tin chung</span>
          </div>

          {!isRrPreSelected ? (
            <div>
              <label className="block text-xs font-semibold text-text-main mb-1.5">
                Phiếu yêu cầu mua hàng <span className="text-rose-500">*</span>
              </label>
              <Select
                placeholder="Chọn phiếu yêu cầu mua hàng đã duyệt..."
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
              <div className="text-[11px] text-text-muted mt-1.5 flex items-center gap-1">
                <InfoCircleOutlined className="text-text-muted" />
                <span>Chỉ hiển thị các phiếu yêu cầu đã được phê duyệt và chưa lập đơn mua hàng.</span>
              </div>
              {eligibleRrs.length === 0 && !isLoadingApprovedRrs && (
                <div className="text-xs text-amber-600 mt-2 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                  Hiện không có phiếu yêu cầu mua hàng nào ở trạng thái đã duyệt chưa lập đơn.
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-white rounded-lg border border-border-divider text-xs">
              <div>
                <span className="text-text-muted block mb-0.5">Căn cứ theo phiếu yêu cầu:</span>
                <span className="font-mono font-bold text-brand text-sm">
                  {activeReplenishment?.documentNo || initialReplenishment?.documentNo || '—'}
                </span>
              </div>
              <div>
                <span className="text-text-muted block mb-0.5">Kho nhập hàng:</span>
                <span className="font-semibold text-text-main">
                  {activeReplenishment?.warehouse?.name || initialReplenishment?.warehouse?.name || '—'}
                </span>
              </div>
              <div>
                <span className="text-text-muted block mb-0.5">Hạn cần hàng:</span>
                <span className="font-medium text-text-main">
                  {activeReplenishment?.neededOn
                    ? new Date(activeReplenishment.neededOn).toLocaleDateString('vi-VN')
                    : '—'}
                </span>
              </div>
            </div>
          )}

          {/* Supplier & Delivery Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-text-main mb-1.5 flex items-center gap-1.5">
                <ShopOutlined className="text-text-muted" />
                <span>Nhà cung cấp</span>
                <span className="text-rose-500">*</span>
              </label>
              <Select
                placeholder="Chọn nhà cung cấp nhận đơn..."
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

            <div>
              <label className="block text-xs font-semibold text-text-main mb-1.5 flex items-center gap-1.5">
                <CalendarOutlined className="text-text-muted" />
                <span>Ngày giao hàng dự kiến</span>
              </label>
              <Input
                type="date"
                value={expectedOn}
                onChange={(e) => setExpectedOn(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Loading detail */}
        {isLoadingDetail && (
          <div className="py-12 text-center bg-white rounded-xl border border-border-divider">
            <Spin tip="Đang tải dữ liệu chi tiết phiếu yêu cầu mua hàng..." />
          </div>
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
              <div className="text-xs text-text-muted">
                Đã chọn <strong className="text-brand font-semibold">{selectedLines.length}</strong> / {lineRows.length} dòng
              </div>
            </div>

            {lineRows.length > 0 ? (
              <div className="border border-border-divider rounded-xl overflow-hidden shadow-2xs bg-white">
                <Table
                  columns={columns}
                  dataSource={lineRows}
                  rowKey="rowKey"
                  pagination={false}
                  size="small"
                  scroll={{ x: 960 }}
                  className="w-full"
                />
              </div>
            ) : (
              <EmptyState
                description="Phiếu yêu cầu này không còn mặt hàng nào cần lập đơn mua (tất cả đã được đặt mua đủ số lượng duyệt)."
              />
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
};

export default CreatePurchaseOrderModal;
