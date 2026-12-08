import { parseExactDecimal } from '@shared/lib/exactDecimal';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckSquareOutlined } from '@ant-design/icons';
import { getCurrentUser, useHasPermission, useNavigateBack } from '@shared/hooks';
import {
  Button,
  DetailPageSkeleton,
  PageContainer,
  PageHeader,
  Result,
} from '@shared/ui';
import { useGetReplenishmentByIdQuery } from '../api/replenishmentsApi';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';

export const ReplenishmentCreatePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const canCreate = useHasPermission('replenishment_request:create');
  const canUpdate = useHasPermission('replenishment_request:update');
  const authorized = isEdit ? canUpdate : canCreate;
  const navigate = useNavigate();
  const goBack = useNavigateBack(id ? `/replenishments/${id}` : '/replenishments');

  const {
    data: detailResponse,
    isLoading,
    error,
    refetch,
  } = useGetReplenishmentByIdQuery(id ?? '', {
    skip: !id || !authorized,
    refetchOnMountOrArgChange: true,
  });

  if (!authorized) {
    return (
      <Result
        status="403"
        title="Truy cập bị từ chối"
        subTitle={
          isEdit
            ? 'Bạn chưa có quyền sửa đề nghị nhập hàng.'
            : 'Bạn chưa có quyền tạo đề nghị nhập hàng.'
        }
      />
    );
  }

  const detailData = detailResponse?.data;

  if (isEdit && isLoading && !detailData) {
    return (
      <DetailPageSkeleton
        title="Cập nhật đề nghị nhập hàng"
        breadcrumbItems={[
          { title: 'Đề nghị nhập', path: '/replenishments' },
          { title: 'Chi tiết', path: `/replenishments/${id}` },
          'Cập nhật',
        ]}
        ariaLabel="Đang tải đề nghị nhập hàng"
      />
    );
  }

  if (isEdit && !detailData) {
    return (
      <Result
        status={error ? 'error' : '404'}
        title={error ? 'Không thể tải đề nghị nhập hàng' : 'Không tìm thấy đề nghị nhập hàng'}
        extra={
          <div className="flex justify-center gap-2">
            <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
            {error && <Button onClick={() => void refetch()}>Thử lại</Button>}
          </div>
        }
      />
    );
  }

  // Only the creator may edit a draft, submitted, or approved request without active POs.
  const isCreator = Boolean(
    detailData && detailData.createdBy?.id === getCurrentUser()?.id,
  );
  const hasActivePurchaseOrder = Boolean(
    detailData?.purchaseReferences?.some(
      (po) => po.workflowStatus?.toUpperCase() !== 'CANCELLED',
    ),
  );
  const resubmit = Boolean(
    isCreator &&
      detailData &&
      ['SUBMITTED', 'APPROVED'].includes(detailData.workflowStatus),
  );
  const approvedEdit = Boolean(
    isCreator && detailData?.workflowStatus === 'APPROVED',
  );
  if (
    isEdit &&
    detailData &&
    (!isCreator ||
      !['DRAFT', 'SUBMITTED', 'APPROVED'].includes(detailData.workflowStatus) ||
      (detailData.workflowStatus === 'APPROVED' && hasActivePurchaseOrder))
  ) {
    return (
      <Result
        status="403"
        title="Không thể chỉnh sửa đề nghị này"
        subTitle="Chỉ người lập mới sửa được đề nghị Bản nháp, Chờ duyệt, hoặc Đã duyệt chưa có đơn mua."
        extra={
          <Button
            variant="outline"
            leftIcon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/replenishments/${detailData.id}`)}
          >
            Về trang chi tiết
          </Button>
        }
      />
    );
  }

  const initialData =
    isEdit && detailData
      ? {
          id: detailData.id,
          version: detailData.version,
          resubmit,
          approvedEdit,
          warehouseId: detailData.warehouse?.id || '',
          neededOn: detailData.neededOn || '',
          triggerReason: detailData.triggerReason || '',
          note: detailData.note || '',
          lines: (detailData.lines || []).map((l) => ({
            id: l.id,
            productId: l.product.id,
            enteredUnit: l.enteredUnit || l.enteredUom?.code || '',
            lotId: l.lotId,
            enteredQty: parseExactDecimal(l.enteredQty)?.toFixed() ?? l.enteredQty,
            ...(l.conversionSnapshot && {
              savedConversion: {
                productId: l.product.id,
                enteredUnit: l.enteredUnit || l.enteredUom?.code || '',
                lotId: l.lotId,
                factor: l.conversionSnapshot,
                baseUnit: l.baseUom?.code,
                isCarton: l.enteredUom?.isCarton ?? undefined,
                areaMm2: l.enteredUom?.areaMm2,
                packagingSnapshot: l.packagingSnapshot,
              },
            }),
            reasonNote: l.reasonNote || '',
            ...(l.independentNeedConfirmed ? { independentNeedConfirmed: true } : {}),
            ...(l.independentNeedReason ? { independentNeedReason: l.independentNeedReason } : {}),
          })),
        }
      : undefined;

  return (
    <PageContainer>
      <PageHeader
        title={
          isEdit && detailData
            ? `Cập nhật đề nghị nhập hàng, ${detailData.documentNo}`
            : 'Tạo đề nghị nhập hàng'
        }
        icon={<CheckSquareOutlined />}
        breadcrumbItems={
          isEdit && detailData
            ? [
                { title: 'Đề nghị nhập', path: '/replenishments' },
                { title: detailData.documentNo, path: `/replenishments/${detailData.id}` },
                'Cập nhật',
              ]
            : [{ title: 'Đề nghị nhập', path: '/replenishments' }, 'Tạo mới']
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
          Quay lại
        </Button>
      </div>
      <ReplenishmentDraftEditor
        key={initialData ? `${initialData.id}:${initialData.version}` : 'create'}
        initialData={initialData}
        onVersionConflict={isEdit ? () => { void refetch(); } : undefined}
        onReturnToDetail={(targetId) => navigate(`/replenishments/${targetId}`)}
        onCancel={goBack}
        onSaved={({ id: savedId }) => {
          navigate(`/replenishments/${savedId}`);
        }}
      />
    </PageContainer>
  );
};

export default ReplenishmentCreatePage;
