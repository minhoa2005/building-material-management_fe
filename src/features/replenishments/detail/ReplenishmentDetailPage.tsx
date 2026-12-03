import { focusFirstFieldError } from '@shared/components/FieldError';
import { ExactDecimal, exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  FileTextOutlined,
  HistoryOutlined,
  LockOutlined,
  ReloadOutlined,
  SendOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';

import {
  getCurrentUser,
  useCurrentRole,
  useHasPermission,
  useNavigateBack,
  useRetryableCommand,
} from '@shared/hooks';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { ownerStore } from '@shared/lib';
import {
  Alert,
  Button,
  Card,
  DetailPageSkeleton,
  PageContainer,
  PageHeader,
  Result,
  Tabs,
  message,
} from '@shared/ui';
import type { ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';
import {
  useCancelReplenishmentMutation,
  useCloseReplenishmentMutation,
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
  useReviewReplenishmentMutation,
  useSubmitReplenishmentMutation,
} from '@features/replenishments/api/replenishmentsApi';
import type {
  EvaluationAcknowledgment,
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentOptionUnit,
  ReplenishmentWorkflowStatus,
} from '@shared/types/replenishments/replenishment.types';
import {
  eligiblePurchaseLines,
  formatDate,
  formatDateTime,
} from '../components/replenishmentUtils';
import { ReplenishmentActionDialogs } from './components/ReplenishmentActionDialogs';
import { ReplenishmentHistoryTab } from './components/ReplenishmentHistoryTab';
import { ReplenishmentLinesTab } from './components/ReplenishmentLinesTab';
import { ReplenishmentReferencesTab } from './components/ReplenishmentReferencesTab';
import { ReplenishmentSmartCards } from './components/ReplenishmentSmartCards';
import { ReplenishmentStatusRibbon } from './components/ReplenishmentStatusRibbon';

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
  const currentUserId = getCurrentUser()?.id;
  const isOwner = role === 'owner';
  const hasCreatePO = useHasPermission('purchase_order:create');
  const hasSupplierRead = useHasPermission('supplier:read');
  const hasApproval = useHasPermission('replenishment_request:approve');
  const hasUpdate = useHasPermission('replenishment_request:update');
  const hasRead = useHasPermission('replenishment_request:read');
  const canCreatePO = role === 'accountant' && hasCreatePO && hasSupplierRead;
  const isMockStoreId = Boolean(id && id.startsWith('rep-'));
  const [legacyOrder, setStoreOrder] = useState<ReplenishmentOrder | undefined>(() =>
    isMockStoreId && id ? ownerStore.getReplenishmentById(id) : undefined,
  );
  const storeOrder = legacyOrder;

  const [activeTab, setActiveTab] = useState<'lines' | 'history' | 'references'>('lines');
  const [selectedModalLine, setSelectedModalLine] = useState<ReplenishmentLineDetail | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);

  const [approvedQtys, setApprovedQtys] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (storeOrder?.items || []).map((line) => [line.id, String(line.approvedQty ?? line.requestedQty)]),
    ),
  );
  const [notes, setNotes] = useState('');
  const [reviewValidated, setReviewValidated] = useState(false);
  const [submitValidation, setSubmitValidation] = useState(0);
  const [lineReasons, setLineReasons] = useState<Record<string, string>>({});
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState('');
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  // The same dialog serves "Từ chối" and "Yêu cầu sửa".
  const [rejectDecision, setRejectDecision] = useState<'REJECT' | 'REVISE'>('REJECT');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const { run: runStableCommand, uncertain: actionUncertain, pendingKind } = useRetryableCommand();
  const retrySubmit = pendingKind === 'submit';
  const [sourceConflict, setSourceConflict] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [closeError, setCloseError] = useState('');
  const [submitAssessmentRequired, setSubmitAssessmentRequired] = useState(false);
  const [actionEvaluations, setActionEvaluations] = useState<EvaluationAcknowledgment[]>([]);

  const {
    data: apiResponse,
    isLoading: isApiLoading,
    error: apiError,
    refetch,
  } = useGetReplenishmentByIdQuery(id || '', { skip: !id || isMockStoreId });

  const { data: optionsRes } = useGetReplenishmentOptionsQuery(
    { mode: 'FILTER' },
    { skip: !id || isMockStoreId },
  );

  const [submitReplenishmentMutation, { isLoading: isSubmittingApi }] =
    useSubmitReplenishmentMutation();
  const [reviewReplenishmentMutation, { isLoading: isReviewingApi }] =
    useReviewReplenishmentMutation();
  const [cancelRequest, { isLoading: cancelling }] = useCancelReplenishmentMutation();
  const [closeRequest, { isLoading: closing }] = useCloseReplenishmentMutation();

  const reloadOrder = () => {
    if (id) {
      if (isMockStoreId) setStoreOrder(ownerStore.getReplenishmentById(id));
      else void refetch();
    }
  };

  const detailData: ReplenishmentDetail | null = apiResponse?.data || null;

  const matchedWarehouse = optionsRes?.data?.warehouses?.find(
    (w) => w.id === detailData?.warehouse?.id,
  );

  const productLookupMap = useMemo(() => {
    const map = new Map<
      string,
      {
        sku?: string;
        name?: string;
        imageUrl?: string;
        lengthMm?: string;
        widthMm?: string;
        baseUnit?: string;
        units?: ReplenishmentOptionUnit[];
      }
    >();
    (optionsRes?.data?.products || []).forEach((p) => {
      map.set(p.id, {
        sku: p.sku,
        name: p.name,
        imageUrl: p.imageUrls?.[0],
        lengthMm: p.lengthMm,
        widthMm: p.widthMm,
        baseUnit: p.baseUnit,
        units: p.units,
      });
    });
    return map;
  }, [optionsRes?.data?.products]);

  const documentNo = detailData?.documentNo || storeOrder?.code || '';
  const rawStatus = (detailData?.workflowStatus || storeOrder?.status || 'draft') as string;
  const normalizedStatus: ReplenishmentWorkflowStatus = useMemo(() => {
    const s = rawStatus.toUpperCase();
    if (s === 'SUBMITTED' || s === 'PENDING') return 'SUBMITTED';
    if (s === 'DRAFT') return 'DRAFT';
    if (s === 'APPROVED' || s === 'PO_CREATED') return 'APPROVED';
    if (s === 'CLOSED') return 'CLOSED';
    if (s === 'REJECTED') return 'REJECTED';
    if (s === 'CANCELLED') return 'CANCELLED';
    return 'DRAFT';
  }, [rawStatus]);

  const warehouseName =
    detailData?.warehouse?.name ||
    matchedWarehouse?.name ||
    (detailData ? detailData.warehouse.id : storeOrder?.warehouseName || 'Chưa xác định kho');
  const warehouseCode = detailData?.warehouse?.code || matchedWarehouse?.code || '';
  const warehouseDisplay = warehouseCode ? `${warehouseName} (${warehouseCode})` : warehouseName;

  const isWarehouseOrSales = role === 'warehouse' || role === 'sales';
  const isSelfRequester = Boolean(
    currentUserId &&
      detailData &&
      (detailData.createdBy?.id === currentUserId || detailData.submittedBy?.id === currentUserId),
  );
  const canApprove =
    isOwner &&
    (hasApproval || isMockStoreId) &&
    (normalizedStatus === 'SUBMITTED' || storeOrder?.status === 'pending') &&
    !isSelfRequester;
  const canEdit =
    isWarehouseOrSales &&
    (hasUpdate || isMockStoreId) &&
    (normalizedStatus === 'DRAFT' || storeOrder?.status === 'draft');
  // The creator may still edit a request that waits for approval; saving sends it again.
  const canEditSubmitted = Boolean(
    isWarehouseOrSales &&
      hasUpdate &&
      normalizedStatus === 'SUBMITTED' &&
      currentUserId &&
      detailData?.createdBy?.id === currentUserId,
  );
  const hasActivePurchaseOrder = Boolean(
    detailData?.purchaseReferences?.some(
      (po) => po.workflowStatus?.toUpperCase() !== 'CANCELLED',
    ),
  );
  const hasDraftPurchaseOrder = Boolean(
    detailData?.purchaseReferences?.some(
      (po) => po.workflowStatus?.toUpperCase() === 'DRAFT',
    ),
  );
  const canClose = Boolean(
    detailData &&
      normalizedStatus === 'APPROVED' &&
      (hasApproval || (hasCreatePO && hasRead)),
  );
  const canCancel = Boolean(
    detailData &&
      (canEdit ||
        (isOwner &&
          hasApproval &&
          detailData.workflowStatus === 'APPROVED' &&
          !hasActivePurchaseOrder) ||
        (isWarehouseOrSales && hasUpdate && detailData.workflowStatus === 'SUBMITTED')),
  );

  const reviewErrors = () => {
    const lines: Record<string, { quantity?: string; reason?: string }> = {};
    let hasApprovedQuantity = false;
    for (const line of detailData?.lines ?? []) {
      const requested = line.qtyBase ?? '0';
      const quantity = parseExactDecimal(approvedQtys[line.id] ?? requested);
      if (!quantity || quantity.lt(0) || quantity.gt(requested) || quantity.decimalPlaces() > 6) {
        lines[line.id] = { quantity: 'Nhập lượng duyệt từ 0 đến lượng đề nghị.' };
        continue;
      }
      if (quantity.gt(0)) hasApprovedQuantity = true;
      const reason = lineReasons[line.id]?.trim() ?? '';
      if (quantity.lt(requested) && (!reason || reason.length > 2000)) {
        lines[line.id] = { reason: 'Nhập lý do duyệt giảm số lượng (tối đa 2.000 ký tự).' };
      }
    }
    return {
      lines,
      notes: notes.trim().length > 2000 ? 'Ghi chú tối đa 2.000 ký tự.' : undefined,
      selection: !hasApprovedQuantity && !Object.keys(lines).length
        ? 'Duyệt số lượng lớn hơn 0 cho ít nhất một dòng, hoặc chọn Từ chối.'
        : undefined,
    };
  };
  const reviewFieldErrors = reviewValidated ? reviewErrors() : undefined;

  const handleApprove = async () => {
    if (!canApprove) return;

    if (detailData) {
      try {
        const generalReason = notes.trim() || 'Phê duyệt yêu cầu bổ sung hàng theo đề xuất';
        const sourceLines = detailData.lines || [];
        if (pendingKind !== 'review') {
          setReviewValidated(true);
          const errors = reviewErrors();
          if (errors.notes || errors.selection) { focusFirstFieldError(); return; }
          if (Object.keys(errors.lines).length) {
            setActiveTab('lines');
            setApproveOpen(false);
            focusFirstFieldError(document.body);
            return;
          }
        }
        const lines = sourceLines.map((line) => {
          const reqBase = line.qtyBase ?? '0';
          const approvedBase = approvedQtys[line.id] ?? reqBase;
          return {
            lineId: line.id,
            approvedQtyBase: exactOrZero(approvedBase).toFixed(),
            reason:
              exactOrZero(approvedBase).lt(reqBase)
                ? lineReasons[line.id]?.trim() || ''
                : undefined,
          };
        });
        await runStableCommand(
          'review',
          {
            id: detailData.id,
            expectedVersion: detailData.version,
            operationKey: crypto.randomUUID(),
            decision: 'APPROVE' as const,
            reason: generalReason,
            lines,
          },
          (value) => reviewReplenishmentMutation(value).unwrap(),
        );

        setApproveOpen(false);
        setNotes('');
        setReviewValidated(false);
        setLineReasons({});
        reloadOrder();
        message.success('Đã duyệt yêu cầu và chuyển cho kế toán lập đơn mua hàng.');
      } catch (cause: unknown) {
        if (cause instanceof Error) message.error(cause.message);
        if ((cause as { status?: number })?.status === 409) reloadOrder();
      }
      return;
    }

    try {
      if (storeOrder) {
        const legacyQuantities = Object.fromEntries(
          Object.entries(approvedQtys).map(([id, qty]) => [id, Number(qty)]),
        );
        ownerStore.approveReplenishment(storeOrder.id, notes.trim(), legacyQuantities);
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
    const revise = rejectDecision === 'REVISE';
    if (!rejectionReason.trim() || rejectionReason.trim().length > 2000) {
      setRejectionError(`Vui lòng nhập lý do ${revise ? 'yêu cầu sửa' : 'từ chối yêu cầu'} (tối đa 2.000 ký tự).`);
      focusFirstFieldError();
      return;
    }
    setRejectionError('');

    if (detailData) {
      try {
        await runStableCommand(
          'review',
          {
            id: detailData.id,
            expectedVersion: detailData.version,
            operationKey: crypto.randomUUID(),
            decision: rejectDecision,
            reason: rejectionReason.trim(),
          },
          (value) => reviewReplenishmentMutation(value).unwrap(),
        );

        setRejectOpen(false);
        setRejectionReason('');
        setRejectionError('');
        reloadOrder();
        message.success(revise ? 'Đã trả đề nghị về để người lập sửa.' : 'Đã từ chối yêu cầu bổ sung.');
      } catch (cause: unknown) {
        if (cause instanceof Error) message.error(cause.message);
        if ((cause as { status?: number })?.status === 409) reloadOrder();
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
    if ((!canEdit && !retrySubmit) || isSubmittingApi) return;
    if (detailData) {
      if (!retrySubmit && !actionEvaluations.length && submitAssessmentRequired) {
        setSubmitValidation((count) => count + 1);
        focusFirstFieldError();
        return;
      }
      setSourceConflict('');
      try {
        await runStableCommand(
          'submit',
          () => ({
            id: detailData.id,
            expectedVersion: detailData.version,
            operationKey: crypto.randomUUID(),
            ...(actionEvaluations.length && { evaluations: actionEvaluations }),
          }),
          async (value) => {
            const result = await submitReplenishmentMutation(value).unwrap();
            if (result?.data?.id !== value.id || !Number.isInteger(result.data.version)) {
              throw new Error('Invalid replenishment submission receipt');
            }
            return result;
          },
        );
        reloadOrder();
        setSubmitOpen(false);
        message.success('Đã gửi yêu cầu bổ sung hàng cho chủ cửa hàng duyệt.');
      } catch (cause: unknown) {
        const apiErr = cause as {
          status?: number;
          data?: {
            code?: string;
            message?: string;
            details?: { invalidLines?: Array<{ lineNo: number; message: string; reason?: string }> };
          };
        };
        if (apiErr?.data?.code === 'ERR-RR-409-004' &&
            apiErr.data.details?.invalidLines?.some((line) => line.reason === 'SOURCE_VERSION_CHANGED')) {
          const affected = apiErr.data.details.invalidLines.map((line) => line.lineNo).join(', ');
          setSourceConflict(`${apiErr.data.code} — Kiểm tra lại chứng từ nguồn của dòng ${affected}.`);
          setSubmitAssessmentRequired(false);
          setSubmitValidation(0);
          setActionEvaluations([]);
          setSubmitOpen(false);
        } else if (cause instanceof Error) {
          message.error('Chưa nhận được kết quả gửi duyệt hợp lệ. Hãy thử lại.');
        }
        if (apiErr?.status === 409) reloadOrder();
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

  const handleCloseCancelModal = () => {
    if (!cancelling && !actionUncertain) {
      setCancelOpen(false);
      setCancelReason('');
      setCancelError('');
    }
  };

  const handleCancelReplenishment = async () => {
    if (!detailData || cancelling) return;
    const trimmed = cancelReason.trim();
    if (!trimmed || trimmed.length > 2000) {
      setCancelError('Vui lòng nhập lý do hủy đề nghị (tối đa 2.000 ký tự).');
      focusFirstFieldError();
      return;
    }
    setCancelError('');

    try {
      await runStableCommand(
        'cancel',
        {
          id: detailData.id,
          expectedVersion: detailData.version,
          operationKey: crypto.randomUUID(),
          reason: trimmed,
        },
        (value) => cancelRequest(value).unwrap(),
      );
      setCancelOpen(false);
      setCancelReason('');
      setCancelError('');
      reloadOrder();
      message.success('Đã hủy đề nghị nhập hàng.');
    } catch (cause) {
      if (cause instanceof Error) message.error(cause.message);
      if ((cause as { status?: number })?.status === 409) reloadOrder();
    }
  };

  const handleCloseCloseModal = () => {
    if (!closing && !actionUncertain) {
      setCloseOpen(false);
      setCloseReason('');
      setCloseError('');
    }
  };

  const handleCloseReplenishment = async () => {
    if (!detailData || closing) return;
    const trimmed = closeReason.trim();
    if (!trimmed || trimmed.length > 2000) {
      setCloseError('Vui lòng nhập lý do đóng đề nghị (tối đa 2.000 ký tự).');
      focusFirstFieldError();
      return;
    }
    setCloseError('');

    try {
      await runStableCommand(
        'close',
        {
          id: detailData.id,
          expectedVersion: detailData.version,
          operationKey: crypto.randomUUID(),
          reason: trimmed,
        },
        (value) => closeRequest(value).unwrap(),
      );
      setCloseOpen(false);
      setCloseReason('');
      setCloseError('');
      reloadOrder();
      message.success('Đã đóng đề nghị nhập hàng.');
    } catch (cause) {
      if (cause instanceof Error) message.error(cause.message);
      if ((cause as { status?: number })?.status === 409) reloadOrder();
    }
  };

  const handleMatchAll = () => {
    if (detailData?.lines) {
      const next: Record<string, string> = {};
      detailData.lines.forEach((l) => {
        next[l.id] = l.qtyBase ?? '0';
      });
      setApprovedQtys(next);
      message.success('Đã khớp toàn bộ số lượng duyệt theo đề xuất.');
    } else if (storeOrder?.items) {
      const next: Record<string, string> = {};
      storeOrder.items.forEach((item) => {
        next[item.id] = String(item.requestedQty);
      });
      setApprovedQtys(next);
      message.success('Đã khớp toàn bộ số lượng duyệt theo đề xuất.');
    }
  };

  const handleResetAllToZero = () => {
    const keys = detailData?.lines
      ? detailData.lines.map((l) => l.id)
      : (storeOrder?.items || []).map((i) => i.id);
    const next: Record<string, string> = {};
    keys.forEach((k) => {
      next[k] = '0';
    });
    setApprovedQtys(next);
    message.info('Đã đặt toàn bộ số lượng duyệt về 0.');
  };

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

  const totalLines = detailData?.lines?.length ?? storeOrder?.items?.length ?? 0;
  const totalRequestedQtyBase = detailData?.lines
    ? detailData.lines.reduce((sum, l) => sum.plus(exactOrZero(l.qtyBase || l.enteredQty)), new ExactDecimal(0)).toFixed()
    : (storeOrder?.items ?? []).reduce(
        (sum, item) => sum.plus(exactOrZero(item.requestedQty).mul(item.sqmPerBox || 1)),
        new ExactDecimal(0),
      ).toFixed();

  const approvedLineBase = (l: ReplenishmentLineDetail) =>
    exactOrZero(approvedQtys[l.id] ?? l.approvedQtyBase ??
      (normalizedStatus === 'APPROVED' || canApprove ? l.qtyBase : '0')).toFixed();

  const totalApprovedQtyBase = detailData?.lines
    ? detailData.lines.reduce((sum, l) => sum.plus(approvedLineBase(l)), new ExactDecimal(0)).toFixed()
    : (storeOrder?.items ?? []).reduce((sum, item) => {
        const approved = approvedQtys[item.id] ?? item.approvedQty ??
          (storeOrder?.status === 'approved' ? item.requestedQty : 0);
        return sum.plus(exactOrZero(approved).mul(item.sqmPerBox || 1));
      }, new ExactDecimal(0)).toFixed();

  const approvedLinesCount = detailData?.lines
    ? detailData.lines.filter((l) => exactOrZero(approvedQtys[l.id] ?? l.approvedQtyBase).gt(0)).length
    : (storeOrder?.items ?? []).filter((item) => exactOrZero(approvedQtys[item.id] ?? item.approvedQty).gt(0)).length;

  const purchaseOrdersCount =
    detailData?.purchaseReferences?.filter(
      (po) => po.workflowStatus?.toUpperCase() !== 'CANCELLED',
    ).length ??
    (storeOrder?.items.filter((i) => Boolean(i.purchaseOrderId)).length ? 1 : 0);

  const baseUomName = detailData?.lines?.[0]?.baseUom?.name || 'm²';

  const detailEligibleLines =
    detailData && normalizedStatus === 'APPROVED'
      ? detailData.lines.filter((line) => {
          const approvedBase = exactOrZero(line.approvedQtyBase);
          if (!approvedBase.gt(0)) return false;
          const links = detailData.purchaseLineLinks || [];
          const linkedBase = links
            .filter((link) => link.replenishmentLineId === line.id)
            .reduce((sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)), new ExactDecimal(0));
          return approvedBase.gt(linkedBase);
        })
      : [];

  const eligibleLines = detailData
    ? detailEligibleLines
    : storeOrder
      ? eligiblePurchaseLines(storeOrder)
      : [];

  const rejectionDecision =
    normalizedStatus === 'REJECTED' ? detailData?.latestDecision : null;
  const decisionAlertReason = rejectionDecision?.reason || storeOrder?.rejectionReason;
  const revisionDecision =
    normalizedStatus === 'DRAFT' && detailData?.latestDecision?.decision === 'REVISE'
      ? detailData.latestDecision
      : null;

  const editTargetId = detailData?.id || id;
  const handleGoToEdit = () => {
    if (editTargetId) {
      navigate(`/replenishments/${editTargetId}/edit`);
    }
  };

  return (
    <PageContainer>
      {/* 1. Document Header and Pipeline Ribbon */}
      <Card className="border-border-divider rounded-md [&_.ant-card-body]:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <PageHeader
              title={
                <span className="break-words">
                  {documentNo}
                </span>
              }
              subtitle={`Yêu cầu bổ sung hàng tồn kho, ${warehouseName}`}
              breadcrumbItems={[
                { title: 'Đề nghị nhập', path: '/replenishments' },
                documentNo,
              ]}
              className="p-0 border-0 pb-0!"
            />
          </div>

          <div className="lg:border-l lg:border-border-divider lg:pl-6 shrink-0 space-y-2">
            <div className="text-xs font-medium text-text-secondary">Tiến trình xử lý</div>
            <ReplenishmentStatusRibbon
              status={normalizedStatus}
              hasPurchaseOrder={purchaseOrdersCount > 0}
            />
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
          Quay lại
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={<ReloadOutlined />} onClick={reloadOrder}>
            Làm mới
          </Button>
          {canCancel && !retrySubmit && (
            <Button
              variant="danger-outline"
              icon={<CloseCircleOutlined />}
              onClick={() => setCancelOpen(true)}
            >
              Hủy phiếu
            </Button>
          )}
          {(canEdit || canEditSubmitted) && !retrySubmit && (
            <Button variant="outline" icon={<EditOutlined />} onClick={handleGoToEdit}>
              Sửa
            </Button>
          )}
          {canEdit && !retrySubmit && (
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={() => {
                setActionEvaluations([]);
                setSubmitOpen(true);
              }}
            >
              Gửi duyệt
            </Button>
          )}
          {canApprove && (
            <>
              <Button
                variant="danger-outline"
                icon={<CloseCircleOutlined />}
                onClick={() => {
                  setRejectDecision('REJECT');
                  setRejectOpen(true);
                }}
              >
                Từ chối
              </Button>
              {detailData && (
                <Button
                  variant="outline"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setRejectDecision('REVISE');
                    setRejectOpen(true);
                  }}
                >
                  Yêu cầu sửa
                </Button>
              )}
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => setApproveOpen(true)}
              >
                Duyệt
              </Button>
            </>
          )}
          {canClose && (
            <Button
              variant="outline"
              icon={<LockOutlined />}
              disabled={hasDraftPurchaseOrder}
              title={
                hasDraftPurchaseOrder
                  ? 'Cần xác nhận hoặc hủy đơn mua hàng nháp trước khi đóng đề nghị'
                  : undefined
              }
              onClick={() => setCloseOpen(true)}
            >
              Đóng đề nghị
            </Button>
          )}
          {canCreatePO && eligibleLines.length > 0 && (
            <Button
              type="primary"
              icon={<ShoppingCartOutlined />}
              onClick={() => setPurchaseOpen(true)}
            >
              Tạo đơn
            </Button>
          )}
          {(detailData || storeOrder) && (
            <ExcelDocumentExportButton
              document={detailData ?? storeOrder!}
              title={documentNo}
            />
          )}
        </div>
      </div>

      {/* 2. Contextual Decision / Segregation-of-Duties Alerts */}
      {actionUncertain && (
        <Alert
          type="warning"
          showIcon
          message="Chưa rõ kết quả thao tác. Thử lại đúng hành động trước; số liệu và mã gửi được giữ nguyên."
          action={retrySubmit && (
            <Button size="small" variant="outline" loading={isSubmittingApi} onClick={() => void handleSubmit()}>
              Thử lại gửi duyệt
            </Button>
          )}
        />
      )}
      {sourceConflict && (
        <Alert
          type="error"
          showIcon
          message={sourceConflict}
          description="Mở bản nháp để xem lại nhu cầu, lưu phiên bản nguồn hiện tại rồi gửi duyệt."
          action={canEdit && (
            <Button size="small" variant="outline" onClick={handleGoToEdit}>Xem lại bản nháp</Button>
          )}
        />
      )}

      {isOwner && hasApproval && normalizedStatus === 'SUBMITTED' && isSelfRequester && (
        <Alert
          type="info"
          showIcon
          message="Không thể tự phê duyệt phiếu do chính bạn lập hoặc gửi duyệt"
          description="Theo quy định phân tách nhiệm vụ, người phê duyệt phải khác người tạo và người gửi yêu cầu."
        />
      )}

      {normalizedStatus === 'CLOSED' && (
        <Alert
          type="info"
          showIcon
          message="Đề nghị đã đóng"
          description={
            <div className="space-y-1 text-(length:--font-size-md) text-text-main">
              <div>{detailData?.closureReason || 'Không ghi nhận lý do đóng.'}</div>
              {(detailData?.closedBy?.fullName || detailData?.closedAt) && (
                <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                  {detailData?.closedBy?.fullName
                    ? `Người đóng: ${detailData.closedBy.fullName}`
                    : 'Người đóng: Chưa rõ'}
                  {detailData?.closedAt ? `, ${formatDateTime(detailData.closedAt)}` : ''}
                </div>
              )}
            </div>
          }
        />
      )}

      {normalizedStatus === 'CANCELLED' && (
        <Alert
          type="warning"
          showIcon
          message="Đề nghị đã bị hủy"
          description={
            <div className="space-y-1 text-sm text-text-main">
              <div>{detailData?.cancelReason || 'Không ghi nhận lý do hủy.'}</div>
              {(detailData?.cancelledBy?.fullName || detailData?.cancelledAt) && (
                <div className="text-xs text-text-secondary tabular-nums">
                  {detailData?.cancelledBy?.fullName
                    ? `Người hủy: ${detailData.cancelledBy.fullName}`
                    : 'Người hủy: Chưa rõ'}
                  {detailData?.cancelledAt ? `, ${formatDateTime(detailData.cancelledAt)}` : ''}
                </div>
              )}
            </div>
          }
        />
      )}

      {revisionDecision && (
        <Alert
          type="warning"
          showIcon
          message="Chủ cửa hàng yêu cầu sửa đề nghị"
          description={
            <div className="space-y-1 text-(length:--font-size-md) text-text-main">
              <div>{revisionDecision.reason}</div>
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                Người yêu cầu: {revisionDecision.decidedBy?.fullName || 'Chủ cửa hàng'},{' '}
                {formatDateTime(revisionDecision.decidedAt)}
              </div>
            </div>
          }
        />
      )}

      {normalizedStatus === 'REJECTED' &&
        decisionAlertReason && (
          <Alert
            type="error"
            showIcon
            message="Đề nghị đã bị từ chối"
            description={
              <div className="space-y-1 text-sm">
                <div>{decisionAlertReason}</div>
                {rejectionDecision && (
                  <div className="text-xs text-text-secondary tabular-nums">
                    Người quyết định: {rejectionDecision.decidedBy?.fullName || 'Chủ cửa hàng'},{' '}
                    {formatDateTime(rejectionDecision.decidedAt)}
                  </div>
                )}
              </div>
            }
            action={
              canEdit && !retrySubmit ? (
                <Button size="small" variant="outline" onClick={handleGoToEdit}>
                  Sửa lại phiếu
                </Button>
              ) : undefined
            }
          />
        )}

      {/* 3. Unified Document Metadata & Divided KPI Strip */}
      <ReplenishmentSmartCards
        totalLines={totalLines}
        totalRequestedQtyBase={totalRequestedQtyBase}
        totalApprovedQtyBase={totalApprovedQtyBase}
        approvedLinesCount={approvedLinesCount}
        purchaseOrdersCount={purchaseOrdersCount}
        baseUomName={baseUomName}
        onViewPurchaseOrders={() => setActiveTab('references')}
        warehouseDisplay={warehouseDisplay}
        neededOnFormatted={formatDate(detailData?.neededOn || storeOrder?.createdAt)}
        createdAtFormatted={formatDateTime(detailData?.createdAt || storeOrder?.createdAt)}
        createdByName={detailData?.createdBy?.fullName || storeOrder?.createdBy || 'Hệ thống'}
        submittedByName={detailData?.submittedBy?.fullName}
        triggerReason={detailData?.triggerReason}
        note={detailData?.note || storeOrder?.notes}
      />

      {/* 4. Main Tabbed Workspace */}
      <Card className="border-border-divider rounded-md">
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
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ApartmentOutlined />
                  <span>Danh sách dòng sản phẩm yêu cầu ({totalLines})</span>
                </span>
              ),
              children: (
                <ReplenishmentLinesTab
                  detailData={detailData}
                  storeOrder={storeOrder}
                  normalizedStatus={normalizedStatus}
                  canApprove={canApprove}
                  approvedQtys={approvedQtys}
                  approvalErrors={reviewFieldErrors?.lines}
                  setApprovedQtys={setApprovedQtys}
                  lineReasons={lineReasons}
                  setLineReasons={setLineReasons}
                  productLookupMap={productLookupMap}
                  baseUomName={baseUomName}
                  approvedLineBase={approvedLineBase}
                  onMatchAll={handleMatchAll}
                  onResetAllToZero={handleResetAllToZero}
                  onOpenSourceModal={handleOpenSourceModal}
                  onNavigatePurchaseOrder={(poId) => navigate(`/purchase-orders/${poId}`)}
                />
              ),
            },
            {
              key: 'history',
              forceRender: true,
              label: (
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <HistoryOutlined />
                  <span>Lịch sử duyệt</span>
                </span>
              ),
              children: <ReplenishmentHistoryTab detailData={detailData} />,
            },
            {
              key: 'references',
              forceRender: true,
              label: (
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <FileTextOutlined />
                  <span>Đơn hàng & giữ chỗ</span>
                </span>
              ),
              children: (
                <ReplenishmentReferencesTab
                  detailData={detailData}
                  onNavigatePurchaseOrder={(poId) => navigate(`/purchase-orders/${poId}`)}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* 5. Action Dialogs & Modals */}
      <ReplenishmentActionDialogs
        detailData={detailData}
        storeOrder={storeOrder}
        documentNo={documentNo}
        warehouseName={warehouseName}
        totalLines={totalLines}
        canApprove={canApprove}
        canEdit={canEdit && !retrySubmit}
        canCreatePO={canCreatePO}
        actionUncertain={actionUncertain}
        isReviewingApi={isReviewingApi}
        isSubmittingApi={isSubmittingApi}
        cancelling={cancelling}
        closing={closing}
        selectedModalLine={selectedModalLine}
        sourceModalOpen={sourceModalOpen}
        onCloseSourceModal={() => {
          setSourceModalOpen(false);
          setSelectedModalLine(null);
        }}
        purchaseOpen={purchaseOpen}
        onClosePurchase={() => setPurchaseOpen(false)}
        onPurchaseSuccess={(newPoId) => {
          setPurchaseOpen(false);
          reloadOrder();
          navigate(`/purchase-orders/${newPoId}`);
        }}
        approveOpen={approveOpen}
        onCloseApprove={() => { if (!actionUncertain && !isReviewingApi) setApproveOpen(false); }}
        notes={notes}
        approvalNoteError={reviewFieldErrors?.notes}
        approvalSelectionError={reviewFieldErrors?.selection}
        onNotesChange={setNotes}
        onApprove={handleApprove}
        rejectOpen={rejectOpen}
        onCloseReject={() => {
          if (actionUncertain || isReviewingApi) return;
          setRejectOpen(false);
          setRejectionError('');
        }}
        rejectDecision={rejectDecision}
        rejectionReason={rejectionReason}
        onRejectionReasonChange={setRejectionReason}
        rejectionError={rejectionError}
        onClearRejectionError={() => setRejectionError('')}
        onReject={handleReject}
        submitOpen={submitOpen && !retrySubmit}
        onCloseSubmit={() => {
          if (isSubmittingApi || actionUncertain) return;
          setSubmitOpen(false);
          setSubmitAssessmentRequired(false);
          setSubmitValidation(0);
          setActionEvaluations([]);
        }}
        onActionEvaluationsChange={setActionEvaluations}
        onAssessmentRequired={setSubmitAssessmentRequired}
        submitValidation={submitValidation}
        onSubmit={handleSubmit}
        cancelOpen={cancelOpen}
        onCloseCancel={handleCloseCancelModal}
        cancelReason={cancelReason}
        onCancelReasonChange={setCancelReason}
        cancelError={cancelError}
        onClearCancelError={() => setCancelError('')}
        onCancelReplenishment={handleCancelReplenishment}
        closeOpen={closeOpen}
        onCloseCloseDialog={handleCloseCloseModal}
        closeReason={closeReason}
        onCloseReasonChange={setCloseReason}
        closeError={closeError}
        onClearCloseError={() => setCloseError('')}
        onCloseReplenishment={handleCloseReplenishment}
        onReloadOrder={reloadOrder}
      />
    </PageContainer>
  );
};
