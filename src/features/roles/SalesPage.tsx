import type { FC } from 'react';
import { ShoppingOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useExecutionListQuery } from '@features/sales-execution/api';
import { RoleLandingPage } from './RoleLandingPage';

/** Sales landing (25/11/2026): live counts of open orders and open deliveries; Sales now lands here after sign-in. */
export const SalesPage: FC = () => {
  const canOrders = useHasPermission('sales_order:read'), canDeliveries = useHasPermission('outbound_delivery:read');
  const orders = useExecutionListQuery({ resource: '/sales-orders', page: 1, status: 'OPEN' }, { skip: !canOrders });
  const deliveries = useExecutionListQuery({ resource: '/outbound-deliveries', page: 1, status: 'OPEN' }, { skip: !canDeliveries });
  return (
  <RoleLandingPage
    title="Tổng quan bán hàng"
    description="Lập yêu cầu mua hàng của khách từ chứng từ nguồn, theo dõi giao hàng và tồn khả dụng để báo cho khách."
    icon={<ShoppingOutlined />}
    actions={[
      { label: 'Yêu cầu mua hàng của khách', description: 'Lập yêu cầu mua hàng của khách mới và theo dõi trạng thái các đơn đã lập.', to: '/orders', permission: 'sales_order:read', count: { value: orders.data?.total, label: 'đơn đang mở' } },
      { label: 'Lệnh giao hàng', description: 'Xem lịch và tiến độ giao của từng đơn.', to: '/outbound-deliveries', permission: 'outbound_delivery:read', count: { value: deliveries.data?.total, label: 'lệnh đang mở' } },
      { label: 'Phiếu xuất bán', description: 'Gửi và theo dõi phiếu xuất bán chờ duyệt.', to: '/goods-issues', permission: 'goods_issue:read' },
      { label: 'Tồn kho', description: 'Kiểm tra tồn khả dụng theo sản phẩm, lô và kho trước khi hứa với khách.', to: '/inventory', permission: 'inventory:read' },
      { label: 'Hàng khách trả', description: 'Lập và theo dõi yêu cầu khách trả hàng.', to: '/returns', permission: 'customer_return:read' },
      { label: 'Giao thất bại', description: 'Theo dõi các lần giao không thành công và hàng đã về kho.', to: '/failed-deliveries', permission: 'failed_delivery:read' },
    ]}
  />
  );
};
