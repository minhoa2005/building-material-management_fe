import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  EditOutlined,
  LockOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  ShopOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import { useNavigateBack, useSessionPermissions } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  DetailPageSkeleton,
  PageContainer,
  PageHeader,
  Result,
  Tabs,
  Tag,
} from '@shared/ui';
import {
  useGetSupplierByIdQuery,
  useGetSupplierDocumentsQuery,
  useGetSupplierHistoryQuery,
  type SupplierCooperationStatus,
  type SupplierDocumentKind,
} from '@features/suppliers/api/suppliersApi';
import { SupplierEditModal, SupplierStatusModal } from '@features/suppliers/components';
import { SUPPLIER_STATUS_META } from '@features/suppliers/constants';
import {
  SupplierCopyButton,
  SupplierDocumentsTab,
  SupplierHistoryTab,
  SupplierProfileSidebar,
} from './components';
import { formatDateTimeVi } from '@shared/lib/format';

const STATUS_ICONS: Record<SupplierCooperationStatus, React.ReactNode> = {
  ACTIVE: <CheckCircleOutlined aria-hidden="true" />,
  SUSPENDED: <PauseCircleOutlined aria-hidden="true" />,
  TERMINATED: <LockOutlined aria-hidden="true" />,
};

export const SupplierDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const goBack = useNavigateBack('/suppliers');
  const permissions = useSessionPermissions();

  const isAuthorized = permissions.includes('supplier:read');
  const canUpdate = permissions.includes('supplier:update');
  const canActivate = permissions.includes('supplier:activate');
  const canReadPO = permissions.includes('purchase_order:read');
  const canReadReceipts = permissions.includes('goods_receipt_inspection:read');
  const canReadReturns = permissions.includes('supplier_return:read');
  const canReadWarehouses = permissions.includes('warehouse_location:read');

  const initialDocKind: SupplierDocumentKind = canReadPO
    ? 'PO'
    : canReadReceipts
      ? 'GR_PURCHASE'
      : canReadReturns
        ? 'SUPPLIER_RETURN'
        : 'PO';

  const [activeTab, setActiveTab] = useState<'documents' | 'history'>('documents');
  const [docKind, setDocKind] = useState<SupplierDocumentKind>(initialDocKind);
  const [docsPage, setDocsPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);

  const docPermissions = useMemo(
    () => ({
      PO: canReadPO,
      GR_PURCHASE: canReadReceipts,
      SUPPLIER_RETURN: canReadReturns,
    }),
    [canReadPO, canReadReceipts, canReadReturns],
  );

  const canReadDocuments = docPermissions[docKind];

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const {
    data: supplierRes,
    isLoading: isLoadingSupplier,
    isFetching: isFetchingSupplier,
    error: supplierError,
    refetch: refetchSupplier,
  } = useGetSupplierByIdQuery(id || '', { skip: !id || !isAuthorized });

  const supplier = supplierRes?.data;

  const {
    data: docsRes,
    isLoading: isLoadingDocs,
    isFetching: isFetchingDocs,
    error: docsError,
    refetch: refetchDocs,
  } = useGetSupplierDocumentsQuery(
    { supplierId: id || '', kind: docKind, page: docsPage, limit: 10 },
    { skip: !id || !isAuthorized || !canReadDocuments },
  );

  const {
    data: historyRes,
    isLoading: isLoadingHistory,
    isFetching: isFetchingHistory,
    error: historyError,
    refetch: refetchHistory,
  } = useGetSupplierHistoryQuery(
    { supplierId: id || '', page: historyPage, limit: 10 },
    { skip: !id || !isAuthorized },
  );

  const { data: warehousesRes } = useGetWarehouseOptionsQuery(undefined, {
    skip: !isAuthorized || !canReadWarehouses,
  });

  const warehouseNameById = useMemo(() => {
    const map = new Map<string, string>();
    const list = warehousesRes?.data?.warehouses ?? [];
    for (const wh of list) {
      const key = wh.id || wh._id;
      if (key) map.set(key, `${wh.code}, ${wh.name}`);
    }
    return map;
  }, [warehousesRes]);

  const documents = docsRes?.data?.items || [];
  const documentsTotal = docsRes?.data?.total ?? documents.length;
  const historyEvents = historyRes?.data?.items || [];
  const historyTotal = historyRes?.data?.total ?? historyEvents.length;

  if (!isAuthorized) {
    return (
      <PageContainer>
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Chủ cửa hàng hoặc Kế toán mới có quyền xem thông tin Nhà cung cấp."
        />
      </PageContainer>
    );
  }

  if (isLoadingSupplier) {
    return (
      <DetailPageSkeleton
        title="Chi tiết nhà cung cấp"
        breadcrumbItems={[{ title: 'Nhà cung cấp', path: '/suppliers' }, 'Chi tiết']}
        ariaLabel="Đang tải thông tin nhà cung cấp"
        tableRows={4}
        tableColumns={4}
      />
    );
  }

  if (supplierError || !supplier) {
    return (
      <PageContainer>
        <Result
          status="404"
          title="Không tìm thấy nhà cung cấp"
          subTitle="Nhà cung cấp này không tồn tại hoặc đã bị xóa."
          extra={
            <Button leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const statusMeta = SUPPLIER_STATUS_META[supplier.status] || SUPPLIER_STATUS_META.ACTIVE;

  const handleRefresh = () => {
    refetchSupplier();
    if (canReadDocuments) refetchDocs();
    refetchHistory();
  };

  return (
    <PageContainer>
      <PageHeader
        title={supplier.name}
        icon={<ShopOutlined aria-hidden="true" />}
        breadcrumbItems={[{ title: 'Nhà cung cấp', path: '/suppliers' }, supplier.code]}
        subtitle={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 text-sm text-text-secondary">
            <span className="inline-flex items-center gap-1">
              <span className="rounded-md bg-bg-surface px-3 py-0.5 font-mono text-xs font-semibold text-text-main">
                Mã: {supplier.code}
              </span>
              <SupplierCopyButton value={supplier.code} label="mã nhà cung cấp" />
            </span>

            <Tag color={statusMeta.tagColor} icon={STATUS_ICONS[supplier.status]}>
              {statusMeta.label}
            </Tag>

            {supplier.taxCode ? (
              <span>
                MST:{' '}
                <span className="font-mono font-medium text-text-main">{supplier.taxCode}</span>
              </span>
            ) : null}

            <span className="tabular-nums">
              Cập nhật:{' '}
              <span className="text-text-main">
                {supplier.updatedAt ? formatDateTimeVi(supplier.updatedAt) : '—'}
              </span>
            </span>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
          Quay lại
        </Button>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <Button
            variant="outline"
            leftIcon={<ReloadOutlined />}
            loading={isFetchingSupplier || isFetchingDocs || isFetchingHistory}
            onClick={handleRefresh}
          >
            Làm mới
          </Button>

          {canUpdate ? (
            <Button
              type="primary"
              leftIcon={<EditOutlined />}
              onClick={() => setEditModalOpen(true)}
              className="w-full sm:w-auto"
            >
              Sửa thông tin
            </Button>
          ) : null}

          {canActivate ? (
            <Button
              variant={supplier.status === 'ACTIVE' ? 'danger-outline' : 'primary'}
              leftIcon={supplier.status === 'ACTIVE' ? <LockOutlined /> : <UnlockOutlined />}
              onClick={() => setStatusModalOpen(true)}
              className="w-full sm:w-auto"
            >
              {supplier.status === 'ACTIVE' ? 'Khóa / Trạng thái' : 'Mở khóa / Trạng thái'}
            </Button>
          ) : null}
        </div>
      </div>

      {supplier.status !== 'ACTIVE' ? (
        <Alert
          type={supplier.status === 'TERMINATED' ? 'error' : 'warning'}
          showIcon
          title={
            supplier.status === 'TERMINATED'
              ? 'Nhà cung cấp đã ngừng hợp tác, Chỉ lưu trữ hồ sơ và chứng từ lịch sử.'
              : 'Nhà cung cấp đang tạm dừng hợp tác, Không thể chọn khi lập đơn mua hàng mới.'
          }
          description={supplier.statusReason ? `Lý do: ${supplier.statusReason}` : undefined}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-8">
          <Card className="p-6">
            <Tabs
              activeKey={activeTab}
              onChange={(key) => setActiveTab(key as 'documents' | 'history')}
              items={[
                {
                  key: 'documents',
                  label: 'Phiếu liên quan',
                  children: (
                    <SupplierDocumentsTab
                      docKind={docKind}
                      onDocKindChange={(nextKind) => {
                        setDocKind(nextKind);
                        setDocsPage(1);
                      }}
                      documents={documents}
                      documentsTotal={documentsTotal}
                      docsPage={docsPage}
                      onPageChange={setDocsPage}
                      isLoading={isLoadingDocs}
                      isFetching={isFetchingDocs}
                      hasError={Boolean(docsError)}
                      onRetry={() => refetchDocs()}
                      permissions={docPermissions}
                      warehouseNameById={warehouseNameById}
                    />
                  ),
                },
                {
                  key: 'history',
                  label: isLoadingHistory
                    ? 'Lịch sử thay đổi'
                    : `Lịch sử thay đổi (${historyTotal})`,
                  children: (
                    <SupplierHistoryTab
                      events={historyEvents}
                      total={historyTotal}
                      page={historyPage}
                      onPageChange={setHistoryPage}
                      isLoading={isLoadingHistory}
                      isFetching={isFetchingHistory}
                      hasError={Boolean(historyError)}
                      onRetry={() => refetchHistory()}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-6 lg:col-span-4">
          <SupplierProfileSidebar
            supplier={supplier}
            canUpdate={canUpdate}
            onEditClick={() => setEditModalOpen(true)}
          />
        </aside>
      </div>

      {canUpdate && editModalOpen ? (
        <SupplierEditModal
          supplier={supplier}
          onClose={() => setEditModalOpen(false)}
          onUpdated={() => {
            refetchSupplier();
            refetchHistory();
          }}
        />
      ) : null}

      {canActivate && statusModalOpen ? (
        <SupplierStatusModal
          supplier={supplier}
          onClose={() => setStatusModalOpen(false)}
          onUpdated={() => {
            refetchSupplier();
            refetchHistory();
          }}
        />
      ) : null}
    </PageContainer>
  );
};

export default SupplierDetailPage;
