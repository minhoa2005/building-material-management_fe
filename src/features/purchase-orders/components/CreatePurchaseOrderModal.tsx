import React, { useEffect, useMemo, useState } from 'react';
import { PurchaseCoverageReview, purchaseCoverageConflict, type PurchaseCoverageEvaluation } from './PurchaseCoverageReview';
import { useRetryableCommand } from '@shared/hooks';
import {
  CalendarOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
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

export interface CreatePurchaseOrderModalProps {
  open: boolean;
  onClose: () => void;
  replenishmentId?: string;
  initialReplenishment?: ReplenishmentDetail;
  onSuccess?: (newPoId: string) => void;
}

interface LineRowState {
  id: string; // Replenishment line ID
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
  selected: boolean;
  error?: string;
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
  const [coverageRows,setCoverageRows]=useState<PurchaseCoverageEvaluation[]>([]);
  const [coverageAcknowledgments,setCoverageAcknowledgments]=useState<Array<{lineId:string;evaluationKey:string}>>([]);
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
          id: line.id,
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
          selected: roundedRemainingEntered > 0,
        };
      })
      .filter((row) => row.approvedQtyBase > 0);

    setLineRows(rows);
  }, [activeReplenishment]);

  const handleQtyChange = (rowId: string, val: string) => {
    setLineRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const num = Number(val);
        let error: string | undefined = undefined;
        if (!val.trim() || isNaN(num) || num <= 0) {
          error = 'Số lượng phải lớn hơn 0';
        } else if (num > r.remainingEnteredQty) {
          error = `Tối đa ${r.remainingEnteredQty} ${r.uomName}`;
        }
        return { ...r, enteredQty: val, error };
      }),
    );
  };

  const handleRowSelect = (rowId: string, checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          selected: checked,
          enteredQty: checked && !r.enteredQty ? String(r.remainingEnteredQty) : r.enteredQty,
          error: undefined,
        };
      }),
    );
  };

  const handleSelectAll = (checked: boolean) => {
    setLineRows((prev) =>
      prev.map((r) => (r.remainingEnteredQty > 0 ? { ...r, selected: checked } : r)),
    );
  };

  const selectedLines = useMemo(() => lineRows.filter((r) => r.selected), [lineRows]);

  const totalOrderedQty = useMemo(() => {
    return selectedLines.reduce((sum, r) => {
      const num = Number(r.enteredQty);
      return sum + (isNaN(num) || num <= 0 ? 0 : num);
    }, 0);
  }, [selectedLines]);

  const handleSubmit = async () => {
    setFormError('');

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

    let hasError = false;
    selectedLines.forEach((line) => {
      const num = Number(line.enteredQty);
      if (!line.enteredQty.trim() || isNaN(num) || num <= 0 || num > line.remainingEnteredQty) {
        hasError = true;
      }
    });

    if (hasError) {
      setFormError('Vui lòng kiểm tra lại số lượng đặt mua của các mặt hàng đã chọn.');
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
        ...(coverageAcknowledgments.length && {evaluations:coverageAcknowledgments}),
        warehouseId,
        supplierId: selectedSupplierId,
        expectedOn: expectedOn ? new Date(`${expectedOn}T00:00:00.000Z`).toISOString() : undefined,
        creationKey,
        lines: selectedLines.map((l) => ({
          rrLineId: l.id,
          approvalId,
          enteredQty: l.enteredQty.trim(),
        })),
      }, value=>createPurchaseOrder(value).unwrap()) as {message?:string;data:{id:string}};

      message.success(res.message || 'Lập đơn mua hàng thành công!');
      onSuccess?.(res.data.id);
      onClose();
    } catch (err: unknown) {
      setCoverageRows(purchaseCoverageConflict(err));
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
          <input
            type="checkbox"
            aria-label="Chọn tất cả mặt hàng"
            checked={lineRows.length > 0 && lineRows.every((r) => r.selected || r.remainingEnteredQty <= 0)}
            onChange={(e) => handleSelectAll(e.target.checked)}
            className="w-4 h-4 rounded border-border-divider text-brand focus:ring-brand cursor-pointer transition-colors"
          />
        </div>
      ),
      key: 'select',
      width: 48,
      align: 'center',
      render: (_, row) => (
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            aria-label={`Chọn mặt hàng ${row.productSku}`}
            checked={row.selected}
            disabled={row.remainingEnteredQty <= 0}
            onChange={(e) => handleRowSelect(row.id, e.target.checked)}
            className="w-4 h-4 rounded border-border-divider text-brand focus:ring-brand cursor-pointer disabled:opacity-40 transition-colors"
          />
        </div>
      ),
    },
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 280,
      render: (_, row) => (
        <div className="space-y-0.5 py-1">
          <div className="font-mono font-semibold text-text-main text-xs tracking-tight">
            {row.productSku}
          </div>
          <div className="text-xs text-text-secondary line-clamp-1 font-normal" title={row.productName}>
            {row.productName}
          </div>
        </div>
      ),
    },
    {
      title: 'ĐVT',
      key: 'uom',
      width: 80,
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
      width: 120,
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
      width: 110,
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
      width: 120,
      align: 'right',
      render: (_, row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold tabular-nums ${
            row.remainingEnteredQty > 0
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-neutral-100 text-neutral-400'
          }`}
        >
          {row.remainingEnteredQty.toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Số lượng đặt mua',
      key: 'orderQty',
      width: 180,
      render: (_, row) => (
        <div className="py-1">
          <Input
            aria-label={`Số lượng đặt mua ${row.productSku}`}
            type="number"
            min={0.01}
            max={row.remainingEnteredQty}
            step="any"
            value={row.enteredQty}
            disabled={!row.selected || row.remainingEnteredQty <= 0}
            onChange={(e) => handleQtyChange(row.id, e.target.value)}
            className={`w-full text-right font-medium tabular-nums ${row.error ? 'border-rose-500! focus:border-rose-500!' : ''}`}
            suffix={<span className="text-[11px] text-text-muted select-none">{row.uomName}</span>}
          />
          {row.error && (
            <div className="text-[11px] text-rose-500 mt-1 leading-tight flex items-center gap-1">
              <span>{row.error}</span>
            </div>
          )}
        </div>
      ),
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
      width={940}
      footer={
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-border-divider">
          <div className="text-xs text-text-secondary flex items-center gap-2">
            <span>Đã chọn: <strong className="text-text-main font-semibold">{selectedLines.length}</strong> mặt hàng</span>
            {selectedLines.length > 0 && totalOrderedQty > 0 && (
              <>
                <span className="text-border-divider">|</span>
                <span>
                  Tổng số lượng đặt mua:{' '}
                  <strong className="text-brand font-semibold tabular-nums">
                    {Math.round(totalOrderedQty * 1000) / 1000}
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
        <PurchaseCoverageReview rows={coverageRows} onConfirm={rows=>{setCoverageAcknowledgments(rows);setCoverageRows([]);setFormError('');}}/>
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
                <Tag color="blue" className="text-[11px] font-medium font-mono">
                  {lineRows.length} mặt hàng
                </Tag>
              </div>
              <div className="text-xs text-text-muted">
                Đã chọn <strong className="text-brand font-semibold">{selectedLines.length}</strong> / {lineRows.length} mặt hàng
              </div>
            </div>

            {lineRows.length > 0 ? (
              <div className="border border-border-divider rounded-xl overflow-hidden shadow-2xs bg-white">
                <Table
                  columns={columns}
                  dataSource={lineRows}
                  rowKey="id"
                  pagination={false}
                  size="small"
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
