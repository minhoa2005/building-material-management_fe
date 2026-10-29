import React, { useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  SendOutlined,
  ShoppingCartOutlined,
  ReloadOutlined,
  InfoCircleOutlined,
  HistoryOutlined,
  ApartmentOutlined,
  LockOutlined,
  FileTextOutlined,
} from '@ant-design/icons';

import { useCurrentRole } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Loader,
  PageHeader,
  Result,
  Table,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@shared/lib';
import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';
import {
  eligiblePurchaseLines,
  formatQuantity,
  workflowStatusMeta,
  decisionMeta,
  triggerTypeMeta,
  formatDate,
  formatDateTime,
  formatDecimalNumber,
} from '../components/replenishmentUtils';
import { CreatePurchaseOrdersDialog } from './components/CreatePurchaseOrdersDialog';
import { ReplenishmentSourceModal } from '../components/ReplenishmentSourceModal';
import { useGetReplenishmentByIdQuery } from '@features/replenishments/api/replenishmentsApi';
import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentWorkflowStatus,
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
  const isOwner = role === 'owner';
  const isAccountant = role === 'accountant';
  const allowLegacyStore = isOwner || isAccountant;
  const [legacyOrder, setStoreOrder] = useState<ReplenishmentOrder | undefined>(() =>
    allowLegacyStore && id ? ownerStore.getReplenishmentById(id) : undefined,
  );
  const storeOrder = allowLegacyStore ? legacyOrder : undefined;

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
  const [rejectionReason, setRejectionReason] = useState('');
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);

  // Fetch via RTK Query (skip if legacy store id from tests)
  const isMockStoreId = Boolean(allowLegacyStore && id && id.startsWith('rep-'));
  const {
    data: apiResponse,
    isLoading: isApiLoading,
    error: apiError,
    refetch,
  } = useGetReplenishmentByIdQuery(id || '', {
    skip: !id || isMockStoreId,
  });

  const reloadOrder = () => {
    if (id) {
      setStoreOrder(ownerStore.getReplenishmentById(id));
      refetch();
    }
  };

  // Active replenishment data (prefer real API, fallback to storeOrder)
  const detailData: ReplenishmentDetail | null = apiResponse?.data || null;

  // Derive unified presentation fields
  const documentNo = detailData?.documentNo || storeOrder?.code || '';
  const version = detailData?.version ?? 1;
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
    detailData?.warehouse?.name || storeOrder?.warehouseName || 'Kho trung tâm';
  const warehouseCode = detailData?.warehouse?.code || 'WH-HN';

  const canApprove =
    isOwner && (normalizedStatus === 'SUBMITTED' || storeOrder?.status === 'pending');
  const canEdit =
    isAccountant && (normalizedStatus === 'DRAFT' || storeOrder?.status === 'draft');

  // Action handlers
  const handleApprove = () => {
    if (!canApprove) return;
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

  const handleReject = () => {
    if (!canApprove) return;
    if (!rejectionReason.trim()) {
      message.error('Nhập lý do từ chối yêu cầu.');
      return;
    }
    try {
      if (storeOrder) {
        ownerStore.rejectReplenishment(storeOrder.id, rejectionReason.trim());
      }
      reloadOrder();
      setRejectOpen(false);
      message.success('Đã từ chối yêu cầu bổ sung.');
    } catch (cause) {
      message.error(cause instanceof Error ? cause.message : 'Không thể từ chối yêu cầu.');
      setRejectOpen(false);
    }
  };

  const handleSubmit = () => {
    if (!canEdit) return;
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

  // Loading and Not-Found guards
  const isLoading = isApiLoading && !storeOrder;
  if (isLoading) return <Loader />;

  if (!detailData && !storeOrder) {
    return (
      <Result
        status={apiError ? 'error' : '404'}
        title={apiError ? 'Không thể tải yêu cầu' : 'Không tìm thấy yêu cầu bổ sung'}
        extra={<Button onClick={() => navigate('/replenishments')}>Về danh sách</Button>}
      />
    );
  }

  // Handle line selection for source & snapshot modal
  const handleOpenSourceModal = (line: ReplenishmentLineDetail) => {
    setSelectedModalLine(line);
    setSourceModalOpen(true);
  };

  // Table columns for real backend lines
  const detailColumns: ColumnsType<ReplenishmentLineDetail> = [
    {
      title: '#',
      dataIndex: 'lineNo',
      key: 'lineNo',
      width: 50,
      align: 'center',
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 240,
      render: (_, line) => (
        <div className="space-y-1">
          <div className="font-bold text-brand">{line.product.sku || 'SKU N/A'}</div>
          <div className="font-medium text-text-main text-xs">{line.product.name}</div>
          {line.product.isActive === false && (
            <Tag color="error" className="text-[10px]">
              Ngưng kinh doanh
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Lượng yêu cầu',
      key: 'requestedQty',
      width: 140,
      render: (_, line) => (
        <div>
          <div className="font-bold text-text-main">
            {formatDecimalNumber(line.enteredQty)} {line.enteredUom?.name || line.enteredUom?.code || ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Quy đổi chuẩn',
      key: 'conversion',
      width: 160,
      render: (_, line) => (
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-brand">
            {formatDecimalNumber(line.qtyBase)} {line.baseUom?.name || line.baseUom?.code || 'ĐV chuẩn'}
          </div>
          {line.conversionSnapshot && (
            <div className="text-[11px] text-text-muted">
              (Tỷ lệ quy đổi: {line.conversionSnapshot})
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Lượng duyệt',
      key: 'approvedQty',
      width: 170,
      render: (_, line) => {
        if (canApprove) {
          const currentVal = approvedQtys[line.id] ?? Number(line.enteredQty || 0);
          return (
            <div className="space-y-1">
              <Input
                type="number"
                min={0}
                step={1}
                aria-label={`Số lượng duyệt ${line.product.sku}`}
                value={currentVal}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isInteger(val) && val >= 0) {
                    setApprovedQtys((prev) => ({ ...prev, [line.id]: val }));
                  }
                }}
              />
              <div className="text-[11px] text-text-muted">
                {formatDecimalNumber(currentVal)} {line.enteredUom?.name || ''}
              </div>
            </div>
          );
        }

        if (line.approvedQtyBase != null) {
          return (
            <span className="font-bold text-emerald-600">
              {formatDecimalNumber(line.approvedQtyBase)}{' '}
              {line.baseUom?.name || line.baseUom?.code || ''}
            </span>
          );
        }

        return <span className="text-text-muted italic text-xs">Chưa duyệt</span>;
      },
    },
    {
      title: 'Tồn khả dụng tại kho',
      key: 'currentStock',
      width: 160,
      render: (_, line) => (
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-text-main">
            {formatDecimalNumber(line.currentStock?.availableQtyBase)}{' '}
            {line.currentStock?.baseUom?.name || line.baseUom?.name || ''}
          </div>
          {line.currentStock?.computedAt && (
            <div className="text-[10px] text-text-muted">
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
          <div className="space-y-1.5">
            {trigger ? (
              <Tag color={trigger.tagColor} className="text-[11px]">
                {trigger.label}
              </Tag>
            ) : (
              <Tag className="text-[11px]">Chưa xác định</Tag>
            )}
            <div>
              <Button
                type="link"
                size="small"
                icon={<InfoCircleOutlined />}
                onClick={() => handleOpenSourceModal(line)}
                className="p-0 text-xs text-brand"
              >
                Xem chi tiết đánh giá
              </Button>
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
        <div className="text-xs space-y-1">
          {line.reasonNote && <div>{line.reasonNote}</div>}
          {line.quantityAdjustmentReason && (
            <div className="text-[11px] text-amber-700 bg-amber-50 p-1 rounded">
              Lý do sửa lượng: {line.quantityAdjustmentReason}
            </div>
          )}
          {!line.reasonNote && !line.quantityAdjustmentReason && (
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
      width: 250,
      render: (_, line) => (
        <div className="space-y-1">
          <strong className="text-brand">{line.productSku}</strong>
          <div>{line.productName}</div>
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
        <div>
          Tồn: {line.currentStockSqm} m²
          <div className="text-text-muted">Tối thiểu: {line.minStockSqm} m²</div>
        </div>
      ),
    },
    {
      title: 'SL đề xuất',
      key: 'requested',
      width: 180,
      render: (_, line) => formatQuantity(line, line.requestedQty),
    },
    {
      title: 'SL đã duyệt',
      key: 'approved',
      width: 220,
      render: (_, line) =>
        canApprove ? (
          <div className="space-y-2">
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
            />
            <div className="text-xs text-text-muted">
              {formatQuantity(line, approvedQtys[line.id] ?? line.requestedQty)}
            </div>
          </div>
        ) : line.approvedQty === undefined ? (
          'Chưa duyệt'
        ) : (
          formatQuantity(line, line.approvedQty)
        ),
    },
    {
      title: 'NCC đề xuất',
      dataIndex: 'supplierName',
      key: 'supplier',
      width: 200,
      render: (value?: string) => value || 'Chưa chọn',
    },
    {
      title: 'Ghi chú / PO',
      key: 'notes',
      width: 180,
      render: (_, line) => (
        <div className="space-y-2">
          <span>{line.notes || '—'}</span>
          {line.purchaseOrderId && (
            <Button
              variant="link"
              size="sm"
              onClick={() => navigate(`/purchase-orders/${line.purchaseOrderId}`)}
            >
              Xem PO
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

  const eligibleLines = storeOrder ? eligiblePurchaseLines(storeOrder) : [];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Navigation & Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/replenishments')}
        >
          Quay lại danh sách
        </Button>
        <Button icon={<ReloadOutlined />} onClick={reloadOrder} size="small">
          Làm mới
        </Button>
      </div>

      <PageHeader
        title={documentNo}
        subtitle={`Yêu cầu bổ sung hàng tồn kho · ${warehouseName}`}
        breadcrumbItems={[
          { title: 'Yêu cầu bổ sung', path: '/replenishments' },
          documentNo,
        ]}
      />

      {/* Main Status & Action Card */}
      <Card>
        <div className="flex flex-col justify-between gap-6 sm:flex-row">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Tag color={statusMeta.color} className="text-sm px-2.5 py-0.5">
                {statusMeta.label}
              </Tag>
              <Tag color="blue" className="text-xs">
                Phiên bản v{version}
              </Tag>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs text-text-secondary">
              <div>
                Kho tiếp nhận:{' '}
                <strong className="text-text-main font-semibold">
                  {warehouseName} ({warehouseCode})
                </strong>
              </div>
              <div>
                Ngày cần hàng:{' '}
                <strong className="text-text-main font-semibold">
                  {formatDate(detailData?.neededOn || storeOrder?.createdAt)}
                </strong>
              </div>
              <div>
                Người lập:{' '}
                <strong className="text-text-main font-semibold">
                  {detailData?.createdBy?.fullName || storeOrder?.createdBy || 'Hệ thống'}
                </strong>{' '}
                · Ngày tạo: {formatDateTime(detailData?.createdAt || storeOrder?.createdAt)}
              </div>
              {detailData?.submittedBy && (
                <div>
                  Người gửi duyệt:{' '}
                  <strong className="text-text-main font-semibold">
                    {detailData.submittedBy.fullName}
                  </strong>{' '}
                  · Lúc: {formatDateTime(detailData.submittedAt)}
                </div>
              )}
              {detailData?.triggerReason && (
                <div className="sm:col-span-2">
                  Lý do kích hoạt:{' '}
                  <span className="text-text-main font-medium">{detailData.triggerReason}</span>
                </div>
              )}
              {(detailData?.note || storeOrder?.notes) && (
                <div className="sm:col-span-2">
                  Ghi chú chứng từ:{' '}
                  <span className="text-text-main">{detailData?.note || storeOrder?.notes}</span>
                </div>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-start gap-3">
            {canApprove && (
              <>
                <Button
                  variant="danger-outline"
                  icon={<CloseCircleOutlined />}
                  onClick={() => setRejectOpen(true)}
                >
                  Từ chối
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  onClick={() => setApproveOpen(true)}
                >
                  Phê duyệt
                </Button>
              </>
            )}
            {canEdit && (
              <>
                <Button
                  variant="outline"
                  icon={<EditOutlined />}
                  onClick={() => setEditOpen(true)}
                >
                  Sửa
                </Button>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={() => setSubmitOpen(true)}
                >
                  Gửi duyệt
                </Button>
              </>
            )}
            {isAccountant && eligibleLines.length > 0 && (
              <Button
                type="primary"
                icon={<ShoppingCartOutlined />}
                onClick={() => setPurchaseOpen(true)}
              >
                Tạo đơn mua hàng
              </Button>
            )}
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

      {/* Core Section: Requested Lines Table */}
      <Card
        title={
          <div className="flex items-center gap-2">
            <ApartmentOutlined className="text-brand" />
            <span>Danh sách dòng sản phẩm yêu cầu</span>
          </div>
        }
        className="min-w-0 overflow-hidden"
      >
        {canApprove && (
          <p className="mb-4 text-xs text-text-secondary">
            Nhập số lượng duyệt trên từng dòng; số lượng 0 loại dòng khỏi việc lập đơn mua hàng (PO).
          </p>
        )}

        {detailData?.lines ? (
          <Table<ReplenishmentLineDetail>
            columns={detailColumns}
            dataSource={detailData.lines}
            rowKey="id"
            pagination={false}
            scroll={{ x: 1050 }}
            locale={{ emptyText: <EmptyState description="Chưa có dòng hàng nào" /> }}
          />
        ) : storeOrder ? (
          <Table<ReplenishmentItem>
            columns={legacyColumns}
            dataSource={storeOrder.items}
            rowKey="id"
            pagination={false}
            scroll={{ x: 1180 }}
            locale={{ emptyText: <EmptyState description="Chưa có dòng hàng" /> }}
          />
        ) : null}
      </Card>

      {/* Section 4: Versioned Approval History */}
      {detailData?.approvalHistory && detailData.approvalHistory.length > 0 && (
        <Card
          title={
            <div className="flex items-center gap-2">
              <HistoryOutlined className="text-brand" />
              <span>Lịch sử phê duyệt theo phiên bản</span>
            </div>
          }
        >
          <div className="space-y-4">
            {detailData.approvalHistory.map((approval) => {
              const dec = decisionMeta[approval.decision] || {
                label: approval.decision,
                color: 'default',
              };
              return (
                <div
                  key={approval.id}
                  className="p-3.5 rounded-lg border border-border-divider bg-bg-app space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Tag color={dec.color} className="font-semibold">
                        {dec.label}
                      </Tag>
                      <Tag color="blue">Phiên bản v{approval.documentVersion}</Tag>
                      {approval.isForCurrentVersion && (
                        <Tag color="cyan">Phiên bản hiện hành</Tag>
                      )}
                    </div>
                    <div className="text-text-muted">
                      Thời gian: {formatDateTime(approval.decidedAt)}
                    </div>
                  </div>

                  <div className="text-text-secondary">
                    Người duyệt:{' '}
                    <strong className="text-text-main">
                      {approval.decidedBy?.fullName || 'Chưa xác định'}
                    </strong>
                    {approval.requestedBy?.fullName && (
                      <span className="ml-3">
                        Người yêu cầu duyệt: {approval.requestedBy.fullName}
                      </span>
                    )}
                  </div>

                  {approval.reason && (
                    <div className="p-2 bg-white rounded border border-border-divider text-text-main">
                      <span className="font-semibold text-text-muted">Ý kiến / Lý do: </span>
                      {approval.reason}
                    </div>
                  )}

                  {approval.lines && approval.lines.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-border-divider/50">
                      <div className="text-[11px] font-semibold text-text-muted mb-1">
                        Chi tiết lượng duyệt từng dòng:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {approval.lines.map((l) => (
                          <Tag key={l.lineId} color={l.outcome === 'APPROVE' ? 'green' : 'red'}>
                            Dòng {l.lineId.slice(-4)}: {formatDecimalNumber(l.approvedQtyBase)}{' '}
                            ({l.outcome})
                          </Tag>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Section 5: Related Documents & Allocations */}
      {detailData && (
        <Card
          title={
            <div className="flex items-center gap-2">
              <FileTextOutlined className="text-brand" />
              <span>Chứng từ liên quan & Phân bổ chuỗi cung ứng</span>
            </div>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Purchase orders */}
            <div className="space-y-2">
              <div className="font-semibold text-text-main">
                Đơn mua hàng liên kết (Purchase Orders):
              </div>
              {detailData.purchaseReferences && detailData.purchaseReferences.length > 0 ? (
                <div className="space-y-1.5">
                  {detailData.purchaseReferences.map((po) => (
                    <div
                      key={po.id}
                      className="p-2.5 rounded border border-border-divider bg-bg-app flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-brand font-mono">PO</span>
                        {po.access === 'READABLE' ? (
                          <>
                            <button
                              onClick={() => navigate(`/purchase-orders/${po.id}`)}
                              className="font-medium text-brand hover:underline cursor-pointer"
                            >
                              {po.documentNo || po.id}
                            </button>
                            {po.workflowStatus && <Tag color="blue">{po.workflowStatus}</Tag>}
                          </>
                        ) : (
                          <span className="text-text-muted italic flex items-center gap-1">
                            <LockOutlined className="text-amber-500" />
                            {po.id} (Không có quyền xem chi tiết PO)
                          </span>
                        )}
                      </div>
                      <Tag color={po.access === 'READABLE' ? 'success' : 'default'}>
                        {po.access === 'READABLE' ? 'Được xem' : 'Bị giới hạn'}
                      </Tag>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-text-muted italic">Chưa có đơn mua hàng liên kết.</div>
              )}
            </div>

            {/* Reservations & allocations */}
            <div className="space-y-2">
              <div className="font-semibold text-text-main">
                Giữ chỗ & Phân bổ nguồn cung:
              </div>
              {detailData.reservations?.length > 0 || detailData.allocations?.length > 0 ? (
                <div className="space-y-1.5">
                  {detailData.reservations?.map((res) => (
                    <div
                      key={res.id}
                      className="p-2 rounded border border-border-divider bg-bg-app flex justify-between items-center"
                    >
                      <span>
                        Giữ chỗ nhu cầu: <strong>{formatDecimalNumber(res.qtyBase)}</strong>
                      </span>
                      <Tag color="cyan">{res.status}</Tag>
                    </div>
                  ))}
                  {detailData.allocations?.map((alloc) => (
                    <div
                      key={alloc.id}
                      className="p-2 rounded border border-border-divider bg-bg-app flex justify-between items-center"
                    >
                      <span>
                        Phân bổ cung: <strong>{formatDecimalNumber(alloc.qtyBase)}</strong>
                      </span>
                      <Tag color={alloc.supply.access === 'READABLE' ? 'green' : 'default'}>
                        {alloc.supply.access === 'READABLE' ? 'Đã gán nguồn' : 'Nguồn bị giới hạn'}
                      </Tag>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-text-muted italic">Chưa có bản ghi phân bổ hoặc giữ chỗ.</div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Modal for Line Source & Evaluation details */}
      <ReplenishmentSourceModal
        line={selectedModalLine}
        open={sourceModalOpen}
        onClose={() => {
          setSourceModalOpen(false);
          setSelectedModalLine(null);
        }}
      />

      {/* Legacy Dialogs for edit / approve / reject / submit / purchase */}
      {canEdit && editOpen && storeOrder && (
        <Dialog
          open
          onClose={() => setEditOpen(false)}
          title="Sửa yêu cầu bổ sung"
          width={880}
          footer={null}
          destroyOnHidden
        >
          <ReplenishmentDraftEditor
            order={storeOrder}
            onCancel={() => setEditOpen(false)}
            onSaved={(saved) => {
              setStoreOrder(saved);
              setEditOpen(false);
              message.success(saved.status === 'pending' ? 'Đã gửi duyệt.' : 'Đã lưu nháp.');
            }}
          />
        </Dialog>
      )}

      {isAccountant && purchaseOpen && storeOrder && (
        <CreatePurchaseOrdersDialog
          order={storeOrder}
          onClose={() => setPurchaseOpen(false)}
          onCreated={reloadOrder}
        />
      )}

      <Dialog
        open={canApprove && approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Xác nhận phê duyệt"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setApproveOpen(false)}>
              Huỷ
            </Button>
            <Button type="primary" onClick={handleApprove}>
              Xác nhận duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-xs text-text-secondary">
            Xác nhận phê duyệt yêu cầu bổ sung hàng {documentNo}. Sau khi duyệt, kế toán có thể
            tiến hành lập đơn mua hàng (PO).
          </p>
          <Input.TextArea
            aria-label="Ghi chú phê duyệt"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            placeholder="Ghi chú cho kế toán / người lập..."
          />
        </div>
      </Dialog>

      <Dialog
        open={canApprove && rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Từ chối yêu cầu"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-xs text-text-secondary">
            Nhập lý do từ chối để người tạo yêu cầu nắm rõ nguyên nhân và điều chỉnh nếu cần.
          </p>
          <Input.TextArea
            aria-label="Lý do từ chối"
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Lý do từ chối..."
          />
        </div>
      </Dialog>

      <Dialog
        open={canEdit && submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Gửi yêu cầu cho chủ cửa hàng duyệt"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setSubmitOpen(false)}>
              Huỷ
            </Button>
            <Button type="primary" onClick={handleSubmit}>
              Xác nhận gửi duyệt
            </Button>
          </div>
        }
      >
        <p className="py-4 text-xs text-text-secondary">
          Yêu cầu {documentNo} sẽ được chuyển sang trạng thái <strong>Chờ duyệt</strong> để chủ
          cửa hàng xem xét.
        </p>
      </Dialog>
    </div>
  );
};


