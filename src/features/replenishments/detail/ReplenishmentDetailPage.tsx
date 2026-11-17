import React, { useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  EditOutlined,
  EyeOutlined,
  SendOutlined,
  ShoppingCartOutlined,
  ReloadOutlined,
  InfoCircleOutlined,
  HistoryOutlined,
  ApartmentOutlined,
  LockOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
  UndoOutlined,
  CalendarOutlined,
  UserOutlined,
  HomeOutlined,
} from '@ant-design/icons';

import { useCurrentRole, useHasPermission, useNavigateBack } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  DetailPageSkeleton,
  Dialog,
  EmptyState,
  Input,
  PageContainer,
  PageHeader,
  Result,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@shared/lib';
import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';
import { ReplenishmentActionAssessment } from '../components/ReplenishmentActionAssessment';
import { useRetryableCommand } from '@shared/hooks';
import {
  eligiblePurchaseLines,
  formatQuantity,
  workflowStatusMeta,
  decisionMeta,
  triggerTypeMeta,
  formatDate,
  formatDateTime,
  formatDecimalNumber,
  approvedBaseQuantity,
  lineConversionRounding,
  roundsUpToWhole,
} from '../components/replenishmentUtils';
import { CreatePurchaseOrdersDialog } from './components/CreatePurchaseOrdersDialog';
import { CreatePurchaseOrderModal } from '@features/purchase-orders';
import { ReplenishmentSourceModal } from '../components/ReplenishmentSourceModal';
import { ReplenishmentStatusRibbon } from './components/ReplenishmentStatusRibbon';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { ReplenishmentSmartCards } from './components/ReplenishmentSmartCards';
import {
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
  useSubmitReplenishmentMutation,
  useReviewReplenishmentMutation,
  useCancelReplenishmentMutation,
} from '@features/replenishments/api/replenishmentsApi';
import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentWorkflowStatus,
  EvaluationAcknowledgment,
} from '@features/replenishments/replenishmentTypes';

export const ReplenishmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const role = useCurrentRole();
  return <ReplenishmentDetailContent key={`${id}:${role}`} id={id} role={role} />;
};

const ReplenishmentDetailContent: React.FC<{
  id: string | undefined;
  role: ReturnType<typeof useCurrentRole>;
}> = ({ id, role }) => {
  const navigate = useNavigate();
  const goBack = useNavigateBack('/replenishments');
  const isOwner = role === 'owner';
  const hasCreatePO = useHasPermission('purchase_order:create');
  const hasSupplierRead = useHasPermission('supplier:read');
  const hasApproval = useHasPermission('replenishment_request:approve');
  const hasUpdate = useHasPermission('replenishment_request:update');
  const canCreatePO = role === 'accountant' && hasCreatePO && hasSupplierRead;
  const isMockStoreId = Boolean(id && id.startsWith('rep-'));
  const [legacyOrder, setStoreOrder] = useState<ReplenishmentOrder | undefined>(() =>
    isMockStoreId && id ? ownerStore.getReplenishmentById(id) : undefined,
  );
  const storeOrder = legacyOrder;

  // Active tab state
  const [activeTab, setActiveTab] = useState<'lines' | 'history' | 'references'>('lines');

  // Modal / Drawer states
  const [selectedModalLine, setSelectedModalLine] = useState<ReplenishmentLineDetail | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);

  // Approval / action states
  const [approvedQtys, setApprovedQtys] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      (storeOrder?.items || []).map((line) => [line.id, line.approvedQty ?? line.requestedQty]),
    ),
  );
  const [notes, setNotes] = useState('');
  // H01: each reduced line carries its own explanation.
  const [lineReasons, setLineReasons] = useState<Record<string, string>>({});
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState('');
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const {run: runStableCommand, uncertain: actionUncertain} = useRetryableCommand();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionEvaluations, setActionEvaluations] = useState<EvaluationAcknowledgment[]>([]);
  const [cancelRequest, {isLoading: cancelling}] = useCancelReplenishmentMutation();

  // Fetch via RTK Query (skip if legacy store id from tests)
  const {
    data: apiResponse,
    isLoading: isApiLoading,
    error: apiError,
    refetch,
  } = useGetReplenishmentByIdQuery(id || '', {
    skip: !id || isMockStoreId,
  });

  const { data: optionsRes } = useGetReplenishmentOptionsQuery(
    { mode: 'FILTER' },
    { skip: !id || isMockStoreId },
  );

  const reloadOrder = () => {
    if (id) {
      setStoreOrder(ownerStore.getReplenishmentById(id));
      refetch();
    }
  };

  // Active replenishment data (prefer real API, fallback to storeOrder)
  const detailData: ReplenishmentDetail | null = apiResponse?.data || null;

  const matchedWarehouse = optionsRes?.data?.warehouses?.find(
    (w) => w.id === detailData?.warehouse?.id,
  );

  const productLookupMap = useMemo(() => {
    const map = new Map<string, { sku?: string; name?: string; imageUrl?: string }>();
    (optionsRes?.data?.products || []).forEach((p) => {
      map.set(p.id, {
        sku: p.sku,
        name: p.name,
        imageUrl: p.imageUrls?.[0],
      });
    });
    return map;
  }, [optionsRes?.data?.products]);

  // Derive unified presentation fields
  const documentNo = detailData?.documentNo || storeOrder?.code || '';
  const rawStatus = (detailData?.workflowStatus || storeOrder?.status || 'draft') as string;
  const normalizedStatus: ReplenishmentWorkflowStatus = useMemo(() => {
    const s = rawStatus.toUpperCase();
    if (s === 'SUBMITTED' || s === 'PENDING') return 'SUBMITTED';
    if (s === 'DRAFT') return 'DRAFT';
    if (s === 'APPROVED' || s === 'PO_CREATED') return 'APPROVED';
    if (s === 'REJECTED') return 'REJECTED';
    if (s === 'REVISION_REQUIRED') return 'REVISION_REQUIRED';
    return 'DRAFT';
  }, [rawStatus]);

  const warehouseName =
    detailData?.warehouse?.name ||
    matchedWarehouse?.name ||
    (detailData ? detailData.warehouse.id : storeOrder?.warehouseName || 'Chưa xác định kho');
  const warehouseCode =
    detailData?.warehouse?.code ||
    matchedWarehouse?.code ||
    '';

  const [submitReplenishmentMutation, { isLoading: isSubmittingApi }] =
    useSubmitReplenishmentMutation();
  const [reviewReplenishmentMutation, { isLoading: isReviewingApi }] =
    useReviewReplenishmentMutation();

  const isWarehouseOrSales = role === 'warehouse' || role === 'sales';
  const canApprove =
    isOwner && (hasApproval || isMockStoreId) && (normalizedStatus === 'SUBMITTED' || storeOrder?.status === 'pending');
  const canEdit =
    isWarehouseOrSales && (hasUpdate || isMockStoreId) &&
    (normalizedStatus === 'DRAFT' ||
      normalizedStatus === 'REVISION_REQUIRED' ||
      storeOrder?.status === 'draft');

  // Action handlers
  const handleApprove = async () => {
    if (!canApprove) return;

    if (detailData) {
      try {
        const generalReason = notes.trim() || 'Phê duyệt yêu cầu bổ sung hàng theo đề xuất';
        const sourceLines = detailData.lines || [];
        const invalidQty = sourceLines.find((line) => {
          const value = approvedQtys[line.id] ?? Number(line.enteredQty || 0);
          return !Number.isFinite(value) || value < 0 || value > Number(line.enteredQty || 0);
        });
        if (invalidQty) {
          message.error(`Dòng ${invalidQty.lineNo}: nhập lượng duyệt từ 0 đến lượng đề nghị.`);
          return;
        }
        const lines = sourceLines.map((line) => {
          const userQty = approvedQtys[line.id] ?? Number(line.enteredQty || 0);
          const reqQty = Number(line.enteredQty || 0);
          const approvedBase = userQty === reqQty ? line.qtyBase : approvedBaseQuantity(String(userQty), line.conversionSnapshot || '1', roundsUpToWhole(line));
          return {
            lineId: line.id,
            approvedQtyBase: String(approvedBase),
            reason: Number(approvedBase) < Number(line.qtyBase) ? lineReasons[line.id]?.trim() || '' : undefined,
          };
        });
        const missingReason = lines.findIndex((line) => line.reason === '');
        if (missingReason >= 0) {
          message.error(`Dòng ${sourceLines[missingReason].lineNo}: nhập lý do duyệt giảm số lượng.`);
          return;
        }

        const hasPositive = lines.some((l) => Number(l.approvedQtyBase) > 0);
        if (!hasPositive) {
          message.error('Phải có ít nhất một dòng được duyệt số lượng lớn hơn 0. Nếu từ chối toàn bộ, vui lòng dùng nút Từ chối.');
          return;
        }

        await runStableCommand('review', {
          id: detailData.id,
          expectedVersion: detailData.version,
          operationKey: crypto.randomUUID(),
          decision: 'APPROVE' as const,
          reason: generalReason,
          lines,
        }, value => reviewReplenishmentMutation(value).unwrap());

        setApproveOpen(false);
        setNotes('');
        setLineReasons({});
        reloadOrder();
        message.success('Đã duyệt yêu cầu và chuyển cho kế toán lập đơn mua hàng.');
      } catch (cause: unknown) {
        const apiErr = cause as { data?: { message?: string } };
        message.error(apiErr?.data?.message || 'Không thể duyệt yêu cầu.');
      }
      return;
    }

    try {
      if (storeOrder) {
        ownerStore.approveReplenishment(storeOrder.id, notes.trim(), approvedQtys);
      }
      reloadOrder();
      setApproveOpen(false);
      message.success('Đã duyệt yêu cầu và chuyển cho kế toán lập đơn mua hàng.');
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể duyệt yêu cầu.');
      setApproveOpen(false);
    }
  };

  const handleReject = async () => {
    if (!canApprove) return;
    if (!rejectionReason.trim()) {
      setRejectionError('Vui lòng nhập lý do từ chối yêu cầu.');
      return;
    }
    setRejectionError('');

    if (detailData) {
      try {
        await runStableCommand('review', {
          id: detailData.id,
          expectedVersion: detailData.version,
          operationKey: crypto.randomUUID(),
          decision: 'REJECT' as const,
          reason: rejectionReason.trim(),
        }, value => reviewReplenishmentMutation(value).unwrap());

        setRejectOpen(false);
        setRejectionReason('');
        setRejectionError('');
        reloadOrder();
        message.success('Đã từ chối yêu cầu bổ sung.');
      } catch (cause: unknown) {
        const apiErr = cause as { data?: { message?: string } };
        message.error(apiErr?.data?.message || 'Không thể từ chối yêu cầu.');
      }
      return;
    }

    try {
      if (storeOrder) {
        ownerStore.rejectReplenishment(storeOrder.id, rejectionReason.trim());
      }
      reloadOrder();
      setRejectOpen(false);
      setRejectionReason('');
      setRejectionError('');
      message.success('Đã từ chối yêu cầu bổ sung.');
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể từ chối yêu cầu.');
      setRejectOpen(false);
      setRejectionError('');
    }
  };

  const handleSubmit = async () => {
    if (!canEdit) return;
    if (detailData) {
      try {
        await runStableCommand('submit', {
          id: detailData.id,
          expectedVersion: detailData.version,
          operationKey: crypto.randomUUID(),
          ...(actionEvaluations.length && {evaluations:actionEvaluations}),
        }, value => submitReplenishmentMutation(value).unwrap());
        reloadOrder();
        setSubmitOpen(false);
        message.success('Đã gửi yêu cầu bổ sung hàng cho chủ cửa hàng duyệt.');
      } catch (cause: unknown) {
        const apiErr = cause as { data?: { message?: string; details?: { invalidLines?: Array<{ lineNo: number; message: string }> } } };
        // e.g. a source document changed after the draft was saved: name the affected lines.
        const lines = apiErr?.data?.details?.invalidLines?.map((line) => `Dòng ${line.lineNo}: ${line.message}`).join('; ');
        message.error([apiErr?.data?.message || 'Không thể gửi duyệt.', lines].filter(Boolean).join(' — '));
      }
      return;
    }
    try {
      if (storeOrder) {
        ownerStore.submitReplenishment(storeOrder.id);
      }
      reloadOrder();
      setSubmitOpen(false);
      message.success('Đã gửi yêu cầu cho chủ cửa hàng duyệt.');
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể gửi duyệt.');
      setSubmitOpen(false);
    }
  };

  // Quick batch approval actions for Owner
  const handleMatchAll = () => {
    if (detailData?.lines) {
      const next: Record<string, number> = {};
      detailData.lines.forEach((l) => {
        next[l.id] = Number(l.enteredQty || 0);
      });
      setApprovedQtys(next);
      message.success('Đã khớp toàn bộ số lượng duyệt theo đề xuất.');
    } else if (storeOrder?.items) {
      const next: Record<string, number> = {};
      storeOrder.items.forEach((item) => {
        next[item.id] = item.requestedQty;
      });
      setApprovedQtys(next);
      message.success('Đã khớp toàn bộ số lượng duyệt theo đề xuất.');
    }
  };

  const handleResetAllToZero = () => {
    const keys = detailData?.lines
      ? detailData.lines.map((l) => l.id)
      : (storeOrder?.items || []).map((i) => i.id);
    const next: Record<string, number> = {};
    keys.forEach((k) => {
      next[k] = 0;
    });
    setApprovedQtys(next);
    message.info('Đã đặt toàn bộ số lượng duyệt về 0.');
  };

  // Loading and Not-Found guards
  const isLoading = isApiLoading && !storeOrder;
  if (isLoading) {
    return (
      <DetailPageSkeleton
        title="Chi tiết đề nghị nhập"
        breadcrumbItems={[{ title: 'Đề nghị nhập', path: '/replenishments' }, 'Chi tiết']}
        ariaLabel="Đang tải chi tiết đề nghị nhập"
      />
    );
  }

  if (!detailData && !storeOrder) {
    return (
      <Result
        status={apiError ? 'error' : '404'}
        title={apiError ? 'Không thể tải yêu cầu' : 'Không tìm thấy yêu cầu bổ sung'}
        extra={<Button onClick={goBack}>Quay lại</Button>}
      />
    );
  }

  // Handle line selection for source & snapshot modal
  const handleOpenSourceModal = (line: ReplenishmentLineDetail) => {
    const fallbackProd = productLookupMap.get(line.product.id);
    setSelectedModalLine({
      ...line,
      product: {
        ...line.product,
        sku: line.product.sku || fallbackProd?.sku || null,
        name: line.product.name || fallbackProd?.name || null,
        imageUrl: line.product.imageUrl || fallbackProd?.imageUrl || null,
      },
    });
    setSourceModalOpen(true);
  };

  // Smart Cards metrics calculation
  const totalLines = detailData?.lines?.length ?? storeOrder?.items?.length ?? 0;
  const totalRequestedQtyBase = detailData?.lines
    ? detailData.lines.reduce((sum, l) => sum + Number(l.qtyBase || l.enteredQty || 0), 0)
    : storeOrder?.items
      ? storeOrder.items.reduce((sum, item) => sum + item.requestedQty * (item.sqmPerBox || 1), 0)
      : 0;

  // approvedQtys holds the approver's input in the entered unit; totals are in the base unit.
  const approvedLineBase = (l: ReplenishmentLineDetail) =>
    approvedQtys[l.id] != null
      ? (() => {
          const base = approvedQtys[l.id] * Number(l.conversionSnapshot || 1);
          return roundsUpToWhole(l) ? Math.ceil(Number(base.toFixed(6))) : base;
        })()
      : Number(l.approvedQtyBase ?? (normalizedStatus === 'APPROVED' ? l.qtyBase : 0) ?? 0);

  const totalApprovedQtyBase = detailData?.lines
    ? detailData.lines.reduce((sum, l) => sum + approvedLineBase(l), 0)
    : storeOrder?.items
      ? storeOrder.items.reduce((sum, item) => {
          const approvedVal =
            approvedQtys[item.id] ??
            item.approvedQty ??
            (storeOrder.status === 'approved' ? item.requestedQty : 0);
          return sum + Number(approvedVal || 0) * (item.sqmPerBox || 1);
        }, 0)
      : 0;

  const approvedLinesCount = detailData?.lines
    ? detailData.lines.filter((l) => (approvedQtys[l.id] ?? l.approvedQtyBase ?? 0) > 0).length
    : storeOrder?.items
      ? storeOrder.items.filter((item) => (approvedQtys[item.id] ?? item.approvedQty ?? 0) > 0)
          .length
      : 0;

  const purchaseOrdersCount =
    detailData?.purchaseReferences?.length ??
    (storeOrder?.items.filter((i) => Boolean(i.purchaseOrderId)).length ? 1 : 0);

  const baseUomName = detailData?.lines?.[0]?.baseUom?.name || 'm²';

  // Table columns for real backend lines
  const detailColumns: ColumnsType<ReplenishmentLineDetail> = [
    {
      title: '#',
      dataIndex: 'lineNo',
      key: 'lineNo',
      width: 55,
      align: 'center',
      render: (val) => <span className="font-bold text-text-muted">{val}</span>,
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 280,
      render: (_, line) => {
        const fallbackProd = productLookupMap.get(line.product.id);
        const sku = line.product.sku || fallbackProd?.sku;
        const name = line.product.name || fallbackProd?.name || 'Sản phẩm không rõ';
        const imageUrl = line.product.imageUrl || fallbackProd?.imageUrl;
        return (
          <div className="flex items-center gap-3 py-1 min-w-0">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={name}
                className="w-10 h-10 rounded-lg object-cover border border-border-divider shrink-0 bg-white shadow-2xs"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg border border-border-divider bg-bg-app flex items-center justify-center text-text-muted shrink-0 text-xs font-mono font-bold">
                {sku ? sku.slice(0, 3) : 'SP'}
              </div>
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="font-bold text-brand font-mono text-sm tracking-wide break-all">
                {sku || 'Chưa có mã'}
              </div>
              <div className="font-semibold text-text-main text-sm break-words line-clamp-2">
                {name}
              </div>
              {line.product.isActive === false && (
                <Tag color="error" className="text-xs">
                  Ngưng kinh doanh
                </Tag>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lượng yêu cầu',
      key: 'requestedQty',
      width: 150,
      render: (_, line) => (
        <div className="space-y-0.5 py-1">
          <div className="font-black text-text-main text-base">
            {formatDecimalNumber(line.enteredQty)} {line.enteredUom?.name || line.enteredUom?.code || ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Quy đổi chuẩn',
      key: 'conversion',
      width: 190,
      render: (_, line) => {
        const rounding = lineConversionRounding(
          line.enteredQty,
          line.conversionSnapshot,
          roundsUpToWhole(line),
        );
        return (
          <div className="space-y-0.5 py-1">
            <div className="font-bold text-brand text-sm tabular-nums">
              {formatDecimalNumber(line.qtyBase)}{' '}
              {line.baseUom?.name || line.baseUom?.code || 'ĐV chuẩn'}
            </div>
            {rounding?.roundedUp && (
              <div className="inline-flex items-center gap-1 text-xs font-medium text-status-info tabular-nums">
                <InfoCircleOutlined />
                <span>Làm tròn lên từ {rounding.rawBaseFormatted}</span>
              </div>
            )}
            {line.conversionSnapshot && (
              <div className="text-xs text-text-secondary">
                (Tỷ lệ quy đổi: {line.conversionSnapshot})
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Lượng duyệt',
      key: 'approvedQty',
      width: 210,
      render: (_, line) => {
        if (canApprove) {
          const currentVal = approvedQtys[line.id] ?? Number(line.enteredQty || 0);
          const isModified = currentVal !== Number(line.enteredQty || 0);
          const approvalRounding = lineConversionRounding(
            currentVal,
            line.conversionSnapshot,
            roundsUpToWhole(line),
          );
          const baseUomLabel = line.baseUom?.name || line.baseUom?.code || 'ĐV chuẩn';
          const showBasePreview =
            approvalRounding !== null &&
            (line.enteredUom?.code !== line.baseUom?.code || approvalRounding.roundedUp);
          return (
            <div className="space-y-1 py-1">
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Số lượng duyệt ${line.product.sku || productLookupMap.get(line.product.id)?.sku || line.product.name}`}
                  max={Number(line.enteredQty || 0)}
                  value={Number.isNaN(currentVal) ? '' : currentVal}
                  status={Number.isNaN(currentVal) || currentVal > Number(line.enteredQty || 0) ? 'error' : undefined}
                  onChange={(e) => {
                    // An empty box is "not entered" (NaN), never an implicit 0.
                    const val = e.target.value === '' ? Number.NaN : Number(e.target.value);
                    // Non-base units (e.g. M2) can be fractional; the BE rejects non-integer base qty for whole-unit products.
                    if (Number.isNaN(val) || val >= 0) {
                      setApprovedQtys((prev) => ({ ...prev, [line.id]: val }));
                    }
                  }}
                  className="w-28 font-bold text-center"
                />
                <span className="text-xs font-semibold text-text-secondary">
                  {line.enteredUom?.name || ''}
                </span>
              </div>
              {showBasePreview && (
                <div className="text-xs tabular-nums space-y-0.5">
                  <div className="text-text-secondary font-medium">
                    → {approvalRounding.roundedBaseFormatted} {baseUomLabel}
                  </div>
                  {approvalRounding.roundedUp && (
                    <div className="inline-flex items-center gap-1 text-status-info font-medium">
                      <InfoCircleOutlined />
                      <span>Làm tròn lên từ {approvalRounding.rawBaseFormatted}</span>
                    </div>
                  )}
                </div>
              )}
              {isModified && (
                <div className="text-xs text-amber-700 font-medium">
                  Khác đề xuất ({formatDecimalNumber(line.enteredQty)})
                </div>
              )}
              {Number.isNaN(currentVal) && (
                <div className="text-xs text-status-error">Nhập lượng duyệt</div>
              )}
              {currentVal > Number(line.enteredQty || 0) && (
                <div className="text-xs text-status-error">Không vượt lượng đề nghị</div>
              )}
              {currentVal < Number(line.enteredQty || 0) && (
                <Input
                  size="small"
                  maxLength={2000}
                  placeholder="Lý do duyệt giảm (bắt buộc)"
                  aria-label={`Lý do duyệt giảm dòng ${line.lineNo}`}
                  value={lineReasons[line.id] ?? ''}
                  status={lineReasons[line.id]?.trim() ? undefined : 'error'}
                  onChange={(e) => setLineReasons((prev) => ({ ...prev, [line.id]: e.target.value }))}
                />
              )}
            </div>
          );
        }

        if (line.approvedQtyBase != null) {
          return (
            <span className="font-black text-emerald-700 text-base">
              {formatDecimalNumber(line.approvedQtyBase)}{' '}
              <span className="text-xs font-semibold text-emerald-800">
                {line.baseUom?.name || line.baseUom?.code || ''}
              </span>
            </span>
          );
        }

        return <span className="text-text-muted italic text-xs">Chưa duyệt</span>;
      },
    },
    {
      title: 'Tồn khả dụng tại kho',
      key: 'currentStock',
      width: 170,
      render: (_, line) => (
        <div className="space-y-0.5 py-1">
          <div className="font-bold text-text-main text-sm">
            {formatDecimalNumber(line.currentStock?.availableQtyBase)}{' '}
            {line.currentStock?.baseUom?.name || line.baseUom?.name || ''}
          </div>
          {line.currentStock?.computedAt && (
            <div className="text-[11px] text-text-muted">
              Tính lúc: {formatDateTime(line.currentStock.computedAt)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Nguồn & Căn cứ',
      key: 'source',
      width: 180,
      render: (_, line) => {
        const trigger = line.source?.triggerType
          ? triggerTypeMeta[line.source.triggerType]
          : null;
        return (
          <div className="space-y-2 py-1">
            {trigger ? (
              <Tag color={trigger.tagColor} className="text-xs font-bold px-2.5 py-0.5">
                {trigger.label}
              </Tag>
            ) : (
              <Tag className="text-xs font-medium">Chưa xác định</Tag>
            )}
            <div>
              <button
                type="button"
                onClick={() => handleOpenSourceModal(line)}
                className="p-0 text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer bg-transparent border-0"
              >
                <InfoCircleOutlined />
                <span>Xem chi tiết</span>
              </button>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Ghi chú nhu cầu',
      key: 'notes',
      width: 180,
      render: (_, line) => (
        <div className="text-xs space-y-1 py-1 break-words">
          {line.reasonNote && <div className="text-text-main font-medium">{line.reasonNote}</div>}
          {line.quantityAdjustmentReason && (
            <div className="text-[11px] text-amber-800 bg-amber-50 p-1.5 rounded border border-amber-200">
              Lý do sửa lượng: {line.quantityAdjustmentReason}
            </div>
          )}
          {line.independentNeedReason && (
            <div className="text-[11px] text-blue-800 bg-blue-50 p-1.5 rounded border border-blue-200">
              Giải trình cảnh báo: {line.independentNeedReason}
            </div>
          )}
          {!line.reasonNote && !line.quantityAdjustmentReason && !line.independentNeedReason && (
            <span className="text-text-muted italic">—</span>
          )}
        </div>
      ),
    },
  ];

  // Legacy fallback table columns when running on storeOrder mock
  const legacyColumns: ColumnsType<ReplenishmentItem> = [
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 260,
      render: (_, line) => (
        <div className="space-y-1 py-1">
          <strong className="text-brand font-mono text-sm">{line.productSku}</strong>
          <div className="font-semibold text-text-main text-sm">{line.productName}</div>
          <div className="text-xs text-text-muted">
            {line.colorTone || 'Chưa yêu cầu tone'} · {line.calibre || 'Chưa yêu cầu cỡ'}
          </div>
        </div>
      ),
    },
    {
      title: 'Tồn kho',
      key: 'stock',
      width: 180,
      render: (_, line) => (
        <div className="space-y-0.5 py-1 text-sm">
          <div className="font-bold text-text-main">Tồn: {line.currentStockSqm} m²</div>
          <div className="text-xs text-text-muted">Tối thiểu: {line.minStockSqm} m²</div>
        </div>
      ),
    },
    {
      title: 'SL đề xuất',
      key: 'requested',
      width: 180,
      render: (_, line) => (
        <div className="font-bold text-text-main text-sm">
          {formatQuantity(line, line.requestedQty)}
        </div>
      ),
    },
    {
      title: 'SL đã duyệt',
      key: 'approved',
      width: 220,
      render: (_, line) =>
        canApprove ? (
          <div className="space-y-1.5 py-1">
            <Input
              type="number"
              min={0}
              step={1}
              aria-label={`Số lượng duyệt ${line.productSku}`}
              value={approvedQtys[line.id] ?? line.requestedQty}
              onChange={(event) => {
                const quantity = Number(event.target.value);
                if (Number.isInteger(quantity) && quantity >= 0) {
                  setApprovedQtys((previous) => ({ ...previous, [line.id]: quantity }));
                }
              }}
              className="w-28 font-bold text-center"
            />
            <div className="text-xs text-text-muted font-medium">
              {formatQuantity(line, approvedQtys[line.id] ?? line.requestedQty)}
            </div>
          </div>
        ) : line.approvedQty === undefined ? (
          <span className="text-text-muted italic text-xs">Chưa duyệt</span>
        ) : (
          <span className="font-black text-emerald-700 text-sm">
            {formatQuantity(line, line.approvedQty)}
          </span>
        ),
    },
    {
      title: 'NCC đề xuất',
      dataIndex: 'supplierName',
      key: 'supplier',
      width: 200,
      render: (value?: string) => (
        <span className="font-medium text-text-main text-sm">{value || 'Chưa chọn'}</span>
      ),
    },
    {
      title: 'Ghi chú / Đơn mua',
      key: 'notes',
      width: 180,
      render: (_, line) => (
        <div className="space-y-1.5 py-1">
          <div className="text-xs text-text-main">{line.notes || '—'}</div>
          {line.purchaseOrderId && (
            <Button
              variant="link"
              size="sm"
              leftIcon={<EyeOutlined />}
              onClick={() => navigate(`/purchase-orders/${line.purchaseOrderId}`)}
              className="p-0 text-xs font-semibold text-brand"
            >
              Xem đơn
            </Button>
          )}
        </div>
      ),
    },
  ];

  const statusMeta = workflowStatusMeta[normalizedStatus] || {
    label: normalizedStatus,
    color: 'default',
  };

  const detailEligibleLines =
    detailData && normalizedStatus === 'APPROVED'
      ? detailData.lines.filter((line) => {
          const approvedBase = Number(line.approvedQtyBase || 0);
          if (approvedBase <= 0) return false;
          const links = detailData.purchaseLineLinks || [];
          const linkedBase = links
            .filter((link) => link.replenishmentLineId === line.id)
            .reduce((sum, link) => sum + Number(link.linkedQtyBase || 0), 0);
          return approvedBase - linkedBase > 0;
        })
      : [];

  const storeEligibleLines = storeOrder ? eligiblePurchaseLines(storeOrder) : [];
  const eligibleLines = detailData ? detailEligibleLines : storeEligibleLines;

  return (
    <PageContainer>
      {/* 1. Document Title & Pipeline Status Ribbon */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-2xl border border-border-divider shadow-xs">
        <div className="min-w-0 flex-1">
          <PageHeader
            title={<span className="break-all font-mono">{documentNo}</span>}
            subtitle={`Yêu cầu bổ sung hàng tồn kho · ${warehouseName}`}
            breadcrumbItems={[
              { title: 'Đề nghị nhập', path: '/replenishments' },
              documentNo,
            ]}
            className="p-0 border-0"
          />
          <div className="flex items-center gap-2 mt-2">
            <Tag color={statusMeta.color} className="text-xs font-bold px-2.5 py-0.5">
              {statusMeta.label}
            </Tag>
          </div>
        </div>

        {/* Status Pipeline Ribbon */}
        <div className="lg:border-l lg:border-border-divider/70 lg:pl-6 shrink-0">
          <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-1">
            Trạng thái
          </div>
          <ReplenishmentStatusRibbon
            status={normalizedStatus}
            hasPurchaseOrder={purchaseOrdersCount > 0}
          />
        </div>
      </div>

      {/* 2. Navigation & Command Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          leftIcon={<ArrowLeftOutlined />}
          onClick={goBack}
        >
          Quay lại
        </Button>

        {/* Action Buttons Hub */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={<ReloadOutlined />} onClick={reloadOrder}>
            Làm mới
          </Button>
          {canApprove && (
            <>
              <Button
                variant="danger-outline"
                icon={<CloseCircleOutlined />}
                onClick={() => setRejectOpen(true)}
                className="font-bold"
              >
                Từ chối
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => setApproveOpen(true)}
                className="font-bold shadow-xs"
              >
                Duyệt
              </Button>
            </>
          )}
          {canEdit && (
            <>
              <Button
                variant="outline"
                icon={<EditOutlined />}
                onClick={() => setEditOpen(true)}
                className="font-semibold"
              >
                Sửa
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={() => setSubmitOpen(true)}
                className="font-bold shadow-xs"
              >
                Gửi duyệt
              </Button>
            </>
          )}
          {canCreatePO && eligibleLines.length > 0 && (
            <Button
              type="primary"
              icon={<ShoppingCartOutlined />}
              onClick={() => setPurchaseOpen(true)}
              className="font-bold shadow-xs"
            >
              Tạo đơn
            </Button>
          )}
          {(detailData || storeOrder) && <ExcelDocumentExportButton document={detailData ?? storeOrder!} title={documentNo} />}
        </div>
      </div>

      {/* 3. Top Smart KPI Cards */}
      <ReplenishmentSmartCards
        totalLines={totalLines}
        totalRequestedQtyBase={totalRequestedQtyBase}
        totalApprovedQtyBase={totalApprovedQtyBase}
        approvedLinesCount={approvedLinesCount}
        purchaseOrdersCount={purchaseOrdersCount}
        baseUomName={baseUomName}
      />

      {/* 4. Document Information Strip (FastTabs 4-column grid) */}
      <Card className="border-border-divider shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          {/* Kho tiếp nhận */}
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <HomeOutlined /> Kho Tiếp Nhận
            </div>
            <div className="font-bold text-text-main text-sm break-words">
              {warehouseCode ? `${warehouseName} (${warehouseCode})` : warehouseName}
            </div>
          </div>

          {/* Ngày cần hàng */}
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <CalendarOutlined /> Thời Hạn Cần Hàng
            </div>
            <div className="font-bold text-text-main text-sm break-words">
              {formatDate(detailData?.neededOn || storeOrder?.createdAt)}
            </div>
            <div className="text-[11px] text-text-muted">
              Ngày tạo: {formatDateTime(detailData?.createdAt || storeOrder?.createdAt)}
            </div>
          </div>

          {/* Người lập / gửi duyệt */}
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <UserOutlined /> Người Lập Phiếu
            </div>
            <div className="font-bold text-text-main text-sm break-words">
              {detailData?.createdBy?.fullName || storeOrder?.createdBy || 'Hệ thống'}
            </div>
            {detailData?.submittedBy?.fullName && (
              <div className="text-[11px] text-text-muted break-words">
                Gửi duyệt: {detailData.submittedBy.fullName}
              </div>
            )}
          </div>

          {/* Căn cứ & Ghi chú */}
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <FileTextOutlined /> Căn Cứ & Ghi Chú
            </div>
            <div className="font-medium text-text-main text-sm break-words whitespace-pre-wrap leading-relaxed">
              {detailData?.triggerReason ? (
                <div>{detailData.triggerReason}</div>
              ) : null}
              {detailData?.note ? (
                <div className={detailData.triggerReason ? "text-text-muted text-xs mt-1" : ""}>
                  Ghi chú: {detailData.note}
                </div>
              ) : null}
              {!detailData?.triggerReason && !detailData?.note && (
                <span>{storeOrder?.notes || 'Không có ghi chú'}</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Rejection / Revision alert */}
      {storeOrder?.rejectionReason && (
        <Alert
          type="error"
          message="Lý do từ chối"
          description={storeOrder.rejectionReason}
          showIcon
        />
      )}

      {/* 5. Main Tabbed Content Area */}
      <Card className="shadow-xs border-border-divider">
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            if (key === 'lines' || key === 'history' || key === 'references') {
              setActiveTab(key);
            }
          }}
          destroyOnHidden={false}
          items={[
            {
              key: 'lines',
              label: (
                <span className="flex items-center gap-2 text-sm font-bold">
                  <ApartmentOutlined /> Danh sách dòng sản phẩm yêu cầu ({totalLines})
                </span>
              ),
              children: (
                <div className="space-y-4 pt-1">
                  {canApprove && (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-brand/5 border border-brand/20 rounded-xl">
                      <p className="text-xs text-text-secondary m-0">
                        Nhập số lượng duyệt trên từng dòng; số lượng 0 sẽ không đưa vào đơn mua hàng.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          size="small"
                          icon={<ThunderboltOutlined />}
                          onClick={handleMatchAll}
                          className="text-xs font-semibold"
                        >
                          Duyệt gợi ý
                        </Button>
                        <Button
                          size="small"
                          icon={<UndoOutlined />}
                          onClick={handleResetAllToZero}
                          className="text-xs text-text-muted"
                        >
                          Đặt về 0
                        </Button>
                      </div>
                    </div>
                  )}

                  {detailData?.lines ? (
                    <Table<ReplenishmentLineDetail>
                      columns={detailColumns}
                      dataSource={detailData.lines}
                      rowKey="id"
                      pagination={false}
                      scroll={{ x: 1050 }}
                      className="[&_tbody>tr>td.ant-table-cell]:align-top!"
                      locale={{ emptyText: <EmptyState description="Chưa có dòng hàng nào" /> }}
                      summary={(pageData) => {
                        let totalReq = 0;
                        let totalApp = 0;
                        pageData.forEach((l) => {
                          totalReq += Number(l.qtyBase || l.enteredQty || 0);
                          totalApp += approvedLineBase(l);
                        });
                        return (
                          <Table.Summary fixed>
                            <Table.Summary.Row className="bg-bg-app font-bold text-sm">
                              <Table.Summary.Cell index={0} align="center">
                                Σ
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={1}>
                                <span className="font-bold text-text-main">
                                  Tổng cộng: {pageData.length} mặt hàng
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={2}>
                                <span className="text-text-main font-bold">
                                  Tổng yêu cầu: {formatDecimalNumber(totalReq)} {baseUomName}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={3} />
                              <Table.Summary.Cell index={4}>
                                <span className="text-emerald-700 font-bold">
                                  Tổng duyệt: {formatDecimalNumber(totalApp)} {baseUomName}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={5} />
                              <Table.Summary.Cell index={6} />
                              <Table.Summary.Cell index={7} />
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
                    />
                  ) : storeOrder ? (
                    <Table<ReplenishmentItem>
                      columns={legacyColumns}
                      dataSource={storeOrder.items}
                      rowKey="id"
                      pagination={false}
                      scroll={{ x: 1180 }}
                      locale={{ emptyText: <EmptyState description="Chưa có dòng hàng" /> }}
                      summary={(pageData) => {
                        let totalReq = 0;
                        let totalApp = 0;
                        pageData.forEach((item) => {
                          totalReq += item.requestedQty * (item.sqmPerBox || 1);
                          totalApp +=
                            (approvedQtys[item.id] ?? item.approvedQty ?? item.requestedQty) *
                            (item.sqmPerBox || 1);
                        });
                        return (
                          <Table.Summary fixed>
                            <Table.Summary.Row className="bg-bg-app font-bold text-sm">
                              <Table.Summary.Cell index={0}>
                                <span className="font-bold text-text-main">
                                  Tổng cộng: {pageData.length} mặt hàng
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={1} />
                              <Table.Summary.Cell index={2}>
                                <span className="text-text-main font-bold">
                                  Tổng yêu cầu: {formatDecimalNumber(totalReq)} m²
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={3}>
                                <span className="text-emerald-700 font-bold">
                                  Tổng duyệt: {formatDecimalNumber(totalApp)} m²
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={4} />
                              <Table.Summary.Cell index={5} />
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
                    />
                  ) : null}
                </div>
              ),
            },
            {
              key: 'history',
              forceRender: true,
              label: (
                <span className="flex items-center gap-2 text-sm font-bold">
                  <HistoryOutlined /> Lịch sử duyệt
                </span>
              ),
              children: (
                <div className="pt-2">
                  {detailData?.approvalHistory && detailData.approvalHistory.length > 0 ? (
                    <div className="space-y-4">
                      {detailData.approvalHistory.map((approval) => {
                        const dec = decisionMeta[approval.decision] || {
                          label: approval.decision,
                          color: 'default',
                        };
                        return (
                          <div
                            key={approval.id}
                            className="p-4 rounded-xl border border-border-divider bg-bg-app space-y-2.5 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Tag color={dec.color} className="font-bold text-xs px-2.5 py-0.5">
                                  {dec.label}
                                </Tag>
                              </div>
                              <div className="text-xs text-text-muted">
                                Thời gian: {formatDateTime(approval.decidedAt)}
                              </div>
                            </div>

                            <div className="text-text-secondary text-sm">
                              Người duyệt:{' '}
                              <strong className="text-text-main font-semibold">
                                {approval.decidedBy?.fullName || 'Chưa rõ'}
                              </strong>
                              {approval.requestedBy?.fullName && (
                                <span className="ml-3">
                                  Người gửi: {approval.requestedBy.fullName}
                                </span>
                              )}
                            </div>

                            {approval.reason && (
                              <div className="p-3 bg-white rounded-lg border border-border-divider text-text-main break-words whitespace-pre-wrap leading-relaxed">
                                <span className="font-semibold text-text-muted">Ý kiến / Lý do: </span>
                                {approval.reason}
                              </div>
                            )}

                            {approval.lines && approval.lines.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-border-divider/50">
                                <div className="text-xs font-semibold text-text-muted mb-1.5 uppercase tracking-wider">
                                  Chi tiết lượng duyệt từng dòng:
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {approval.lines.map((l, index) => {
                                    const matchingLine = detailData?.lines?.find((line) => line.id === l.lineId);
                                    const lineDisplay = matchingLine
                                      ? `#${matchingLine.lineNo}`
                                      : (l.lineId ? l.lineId.slice(-4) : `#${index + 1}`);
                                    const outcomeLabel = l.outcome === 'APPROVE' ? 'Duyệt' : l.outcome === 'REJECT' ? 'Từ chối' : l.outcome === 'REVISE' ? 'Sửa lại' : l.outcome;
                                    return (
                                      <Tag
                                        key={l.lineId || index}
                                        color={l.outcome === 'APPROVE' ? 'green' : 'red'}
                                        className="text-xs font-semibold px-2 py-0.5"
                                      >
                                        Dòng {lineDisplay}: {formatDecimalNumber(l.approvedQtyBase)}{' '}
                                        ({outcomeLabel})
                                      </Tag>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-text-muted italic bg-bg-app rounded-xl border border-border-divider">
                      Chưa có lịch sử duyệt cho đề nghị này.
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'references',
              forceRender: true,
              label: (
                <span className="flex items-center gap-2 text-sm font-bold">
                  <FileTextOutlined /> Đơn hàng & giữ chỗ
                </span>
              ),
              children: (
                <div className="pt-2">
                  {detailData ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                      {/* Purchase orders */}
                      <div className="space-y-3">
                        <div className="font-bold text-text-main text-base flex items-center gap-2">
                          <ShoppingCartOutlined className="text-brand" />
                          Đơn mua hàng liên kết:
                        </div>
                        {detailData.purchaseReferences && detailData.purchaseReferences.length > 0 ? (
                          <div className="space-y-2">
                            {detailData.purchaseReferences.map((po) => {
                              const poStatusMap: Record<string, string> = {
                                DRAFT: 'Bản nháp',
                                OPEN: 'Chờ nhận',
                                PARTIAL: 'Nhận một phần',
                                COMPLETED: 'Đã nhận đủ',
                                CLOSED: 'Đã đóng',
                                CANCELLED: 'Đã hủy',
                              };
                              return (
                              <div
                                key={po.id}
                                className="p-3 rounded-xl border border-border-divider bg-bg-app flex items-center justify-between hover:border-brand/30 transition-colors"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="font-bold text-brand font-mono text-xs px-2.5 py-0.5 bg-brand/10 rounded-md">
                                    Đơn mua
                                  </span>
                                  {po.access === 'READABLE' ? (
                                    <>
                                      <button
                                        onClick={() => navigate(`/purchase-orders/${po.id}`)}
                                        className="font-bold text-brand hover:underline cursor-pointer text-sm"
                                      >
                                        {po.documentNo || po.id}
                                      </button>
                                      {po.workflowStatus && (
                                        <Tag color="blue" className="text-xs font-medium">
                                          {poStatusMap[po.workflowStatus] || po.workflowStatus}
                                        </Tag>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-text-muted italic flex items-center gap-1 text-xs">
                                      <LockOutlined className="text-amber-500" />
                                      {po.id} (Không có quyền xem chi tiết)
                                    </span>
                                  )}
                                </div>
                                <Tag color={po.access === 'READABLE' ? 'success' : 'default'} className="text-xs">
                                  {po.access === 'READABLE' ? 'Được xem' : 'Bị giới hạn'}
                                </Tag>
                              </div>
                            );})}
                          </div>
                        ) : (
                          <div className="text-text-muted italic p-4 bg-bg-app rounded-xl border border-border-divider">
                            Chưa có đơn mua hàng liên kết.
                          </div>
                        )}
                      </div>

                      {/* Reservations & allocations */}
                      <div className="space-y-3">
                        <div className="font-bold text-text-main text-base flex items-center gap-2">
                          <ApartmentOutlined className="text-brand" />
                          Giữ chỗ & Phân bổ nguồn cung:
                        </div>
                        {detailData.reservations?.length > 0 || detailData.allocations?.length > 0 ? (
                          <div className="space-y-2">
                            {detailData.reservations?.map((res) => {
                              const resStatusMap: Record<string, string> = {
                                ACTIVE: 'Đang giữ',
                                RELEASED: 'Đã nhả',
                                FULFILLED: 'Đã cấp',
                                CANCELLED: 'Đã hủy',
                              };
                              return (
                              <div
                                key={res.id}
                                className="p-3 rounded-xl border border-border-divider bg-bg-app flex justify-between items-center text-sm"
                              >
                                <span>
                                  Giữ chỗ nhu cầu:{' '}
                                  <strong className="text-text-main font-bold">
                                    {formatDecimalNumber(res.qtyBase)}
                                  </strong>
                                </span>
                                <Tag color="cyan" className="text-xs font-semibold">
                                  {resStatusMap[res.status] || res.status}
                                </Tag>
                              </div>
                            );})}
                            {detailData.allocations?.map((alloc) => (
                              <div
                                key={alloc.id}
                                className="p-3 rounded-xl border border-border-divider bg-bg-app flex justify-between items-center text-sm"
                              >
                                <span>
                                  Phân bổ cung:{' '}
                                  <strong className="text-text-main font-bold">
                                    {formatDecimalNumber(alloc.qtyBase)}
                                  </strong>
                                </span>
                                <Tag
                                  color={alloc.supply.access === 'READABLE' ? 'green' : 'default'}
                                  className="text-xs font-semibold"
                                >
                                  {alloc.supply.access === 'READABLE' ? 'Đã gán nguồn' : 'Nguồn bị giới hạn'}
                                </Tag>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-text-muted italic p-4 bg-bg-app rounded-xl border border-border-divider">
                            Chưa có bản ghi phân bổ hoặc giữ chỗ.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Modal for Line Source & Evaluation details */}
      <ReplenishmentSourceModal
        line={selectedModalLine}
        open={sourceModalOpen}
        onClose={() => {
          setSourceModalOpen(false);
          setSelectedModalLine(null);
        }}
      />

      {actionUncertain && <Alert type="warning" showIcon message="Chưa rõ kết quả thao tác. Thử lại đúng hành động trước; số liệu và mã gửi được giữ nguyên." />}
      {/* Real API Edit Dialog */}
      {canEdit && editOpen && detailData && (
        <Dialog
          open
          onClose={() => setEditOpen(false)}
          title={`Sửa yêu cầu bổ sung: ${detailData.documentNo}`}
          width={880}
          footer={null}
          destroyOnHidden
        >
          <div className="p-4">
            <ReplenishmentDraftEditor
              initialData={{
                id: detailData.id,
                version: detailData.version,
                warehouseId: detailData.warehouse?.id || '',
                neededOn: detailData.neededOn || '',
                triggerReason: detailData.triggerReason || '',
                note: detailData.note || '',
                lines: (detailData.lines || []).map((l) => ({
                  id: l.id,
                  productId: l.product.id,
                  enteredUnit: l.enteredUnit || l.enteredUom?.code || '',
                  lotId: l.lotId,
                  source: l.sourceInput,
                  enteredQty: l.enteredQty,
                  reasonNote: l.reasonNote || '',
                })),
              }}
              onSaved={() => {
                setEditOpen(false);
                reloadOrder();
              }}
              onCancel={() => setEditOpen(false)}
            />
          </div>
        </Dialog>
      )}



      {canCreatePO && purchaseOpen && (
        detailData ? (
          <CreatePurchaseOrderModal
            open={purchaseOpen}
            onClose={() => setPurchaseOpen(false)}
            replenishmentId={detailData.id}
            initialReplenishment={detailData}
            onSuccess={(newPoId) => {
              setPurchaseOpen(false);
              reloadOrder();
              navigate(`/purchase-orders/${newPoId}`);
            }}
          />
        ) : storeOrder ? (
          <CreatePurchaseOrdersDialog
            order={storeOrder}
            onClose={() => setPurchaseOpen(false)}
            onCreated={reloadOrder}
          />
        ) : null
      )}

      <Dialog
        open={canApprove && approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Xác nhận phê duyệt"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setApproveOpen(false)}>
              Hủy
            </Button>
            <Button type="primary" leftIcon={<CheckCircleOutlined />} loading={isReviewingApi} onClick={handleApprove}>
              Duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-sm text-text-secondary">
            Xác nhận duyệt đề nghị nhập hàng <strong className="text-text-main font-mono">{documentNo}</strong>.
            Sau khi duyệt, kế toán có thể tạo đơn mua hàng.
          </p>
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Ghi chú / Lý do duyệt:
            </label>
            <Input.TextArea
              disabled={actionUncertain}
              aria-label="Ghi chú phê duyệt"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="Nhập ghi chú cho kế toán / người lập (hoặc duyệt theo đề xuất)..."
              className="text-sm"
            />
          </div>
          {detailData && <ReplenishmentActionAssessment disabled={actionUncertain} key={`approve:${detailData.id}:${approveOpen}`} request={detailData} mode="review" />}
        </div>
      </Dialog>

      <Dialog
        open={canApprove && rejectOpen}
        onClose={() => {
          setRejectOpen(false);
          setRejectionError('');
        }}
        title="Từ chối đề nghị"
        footer={
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              onClick={() => {
                setRejectOpen(false);
                setRejectionError('');
              }}
            >
              Hủy
            </Button>
            <Button variant="danger" leftIcon={<CloseCircleOutlined />} loading={isReviewingApi} onClick={handleReject}>
              Từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-sm text-text-secondary">
            Nhập lý do từ chối để người tạo nắm rõ và sửa lại nếu cần.
          </p>
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              disabled={actionUncertain}
              aria-label="Lý do từ chối"
              value={rejectionReason}
              onChange={(event) => {
                setRejectionReason(event.target.value);
                if (rejectionError) setRejectionError('');
              }}
              status={rejectionError ? 'error' : undefined}
              rows={3}
              maxLength={500}
              placeholder="Lý do từ chối..."
              className="text-sm"
            />
            {rejectionError && (
              <span className="mt-1 block text-xs text-status-error">
                {rejectionError}
              </span>
            )}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={canEdit && submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Gửi đề nghị cho chủ cửa hàng duyệt"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setSubmitOpen(false)}>
              Hủy
            </Button>
            <Button type="primary" leftIcon={<SendOutlined />} loading={isSubmittingApi} onClick={handleSubmit}>
              Gửi duyệt
            </Button>
          </div>
        }
      >
        <p className="py-4 text-sm text-text-secondary">
          Đề nghị <strong className="text-text-main">{documentNo}</strong> sẽ chuyển sang trạng thái{' '}
          <strong className="text-brand">Chờ duyệt</strong> để chủ cửa hàng xem xét.
        </p>
        {detailData && <ReplenishmentActionAssessment disabled={actionUncertain} key={`submit:${detailData.id}:${submitOpen}`} request={detailData} onConfirmed={setActionEvaluations} />}
      </Dialog>
      {detailData && (canEdit || (isOwner && hasApproval && detailData.workflowStatus === 'APPROVED' && !detailData.purchaseReferences.length) || (isWarehouseOrSales && hasUpdate && detailData.workflowStatus === 'SUBMITTED')) && <Button variant="outline" leftIcon={<CloseCircleOutlined />} onClick={()=>setCancelOpen(true)}>Hủy phiếu</Button>}
      <Dialog open={cancelOpen} onClose={()=>setCancelOpen(false)} title="Hủy đề nghị nhập hàng" footer={<Button variant="danger" leftIcon={<CloseCircleOutlined />} loading={cancelling} disabled={!cancelReason.trim()} onClick={async()=>{
        if(!detailData)return;
        try{await runStableCommand('cancel',{id:detailData.id,expectedVersion:detailData.version,operationKey:crypto.randomUUID(),reason:cancelReason.trim()},value=>cancelRequest(value).unwrap());setCancelOpen(false);setCancelReason('');reloadOrder();}
        catch(cause){const failure=cause as {data?:{message?:string}};message.error(failure.data?.message || 'Không thể hủy đề nghị.');}
      }}>Hủy phiếu</Button>}><Input.TextArea disabled={actionUncertain} aria-label="Lý do rút hoặc hủy yêu cầu" rows={3} maxLength={2000} value={cancelReason} onChange={event=>setCancelReason(event.target.value)}/></Dialog>
    </PageContainer>
  );
};
