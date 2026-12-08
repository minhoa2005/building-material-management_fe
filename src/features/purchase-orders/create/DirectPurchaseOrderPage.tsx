import { ArrowLeftOutlined, ReloadOutlined, ShoppingOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import {
  Button,
  DetailPageSkeleton,
  PageContainer,
  PageHeader,
  Result,
} from '@shared/ui';
import { useGetPurchaseOrderQuery } from '../api/purchaseOrdersApi';
import { DirectPurchaseOrderEditor } from './DirectPurchaseOrderEditor';

export const DirectPurchaseOrderPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const goBack = useNavigateBack(id ? `/purchase-orders/${id}` : '/purchase-orders');

  const canDirect = useHasPermission('purchase_order:direct');
  const canReadSuppliers = useHasPermission('supplier:read');
  const canReadOrder = useHasPermission('purchase_order:read');
  const authorized = isEdit
    ? canDirect && canReadSuppliers && canReadOrder
    : canDirect && canReadSuppliers;

  const {
    data: detailResponse,
    isLoading,
    error,
    refetch,
  } = useGetPurchaseOrderQuery(id ?? '', {
    skip: !isEdit || !authorized,
    refetchOnMountOrArgChange: true,
  });

  if (!authorized) {
    return (
      <Result
        status="403"
        title="Bạn không có quyền truy cập trang này"
        subTitle={
          isEdit
            ? 'Cần quyền lập đơn không tham chiếu, xem đơn mua hàng và xem nhà cung cấp để cập nhật đơn mua.'
            : 'Cần quyền lập đơn không tham chiếu và xem nhà cung cấp để tạo đơn mua hàng.'
        }
        extra={
          <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
            Quay lại
          </Button>
        }
      />
    );
  }

  const order = detailResponse?.data;

  if (isEdit && isLoading && !order) {
    return (
      <DetailPageSkeleton
        title="Cập nhật đơn mua hàng"
        breadcrumbItems={[
          { title: 'Đơn mua hàng', path: '/purchase-orders' },
          { title: 'Chi tiết', path: `/purchase-orders/${id}` },
          'Cập nhật',
        ]}
        ariaLabel="Đang tải đơn mua hàng"
      />
    );
  }

  if (isEdit && (error || !order)) {
    const status = error && 'status' in error ? error.status : undefined;
    return (
      <Result
        status={status === 404 ? '404' : status === 403 ? '403' : 'error'}
        title={
          status === 404
            ? 'Không tìm thấy đơn mua hàng'
            : status === 403
              ? 'Bạn không có quyền xem đơn mua hàng này'
              : 'Không thể tải đơn mua hàng'
        }
        extra={
          <div className="flex justify-center gap-2">
            <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
            {status !== 404 && status !== 403 && (
              <Button icon={<ReloadOutlined />} onClick={() => void refetch()}>
                Thử lại
              </Button>
            )}
          </div>
        }
      />
    );
  }

  if (
    isEdit &&
    order &&
    (order.workflowStatus !== 'DRAFT' ||
      order.sourceMode !== 'DIRECT' ||
      order.canManage !== true ||
      !order.warehouse?.id)
  ) {
    return (
      <Result
        status="403"
        title="Không thể chỉnh sửa đơn mua hàng này"
        subTitle="Chỉ chỉnh sửa được đơn mua hàng không tham chiếu ở trạng thái Bản nháp trong phạm vi quyền của bạn."
        extra={
          <Button
            variant="outline"
            leftIcon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/purchase-orders/${order.id}`)}
          >
            Về trang chi tiết
          </Button>
        }
      />
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={
          isEdit && order
            ? `Cập nhật đơn mua hàng ${order.documentNo}`
            : 'Tạo đơn mua hàng không tham chiếu'
        }
        icon={<ShoppingOutlined />}
        breadcrumbItems={
          isEdit && order
            ? [
                { title: 'Đơn mua hàng', path: '/purchase-orders' },
                { title: order.documentNo, path: `/purchase-orders/${order.id}` },
                'Cập nhật',
              ]
            : [{ title: 'Đơn mua hàng', path: '/purchase-orders' }, 'Tạo mới']
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>
          Quay lại
        </Button>
      </div>
      <DirectPurchaseOrderEditor
        key={isEdit && order ? `${order.id}:${order.version}` : 'create'}
        initialOrder={isEdit ? order : undefined}
        onVersionConflict={isEdit ? () => void refetch() : undefined}
        onCancel={goBack}
        onSaved={(savedId) => navigate(`/purchase-orders/${savedId}`)}
      />
    </PageContainer>
  );
};

export default DirectPurchaseOrderPage;
