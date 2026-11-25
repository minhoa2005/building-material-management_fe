import React from 'react';
import { ArrowRightOutlined, AccountBookOutlined, ShoppingOutlined } from '@ant-design/icons';
import { Button, Card, PageContainer, PageHeader } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useExecutionListQuery } from '@features/sales-execution/api';

interface LandingAction {
  label: string;
  description: string;
  to: string;
  permission: string;
  /** Live count shown on the card (e.g. open orders); undefined hides it. */
  count?: { value?: number; label: string };
}

export interface RoleLandingPageProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  actions: LandingAction[];
}

function ActionCard({ action }: { action: LandingAction }) {
  const allowed = useHasPermission(action.permission);
  if (!allowed) return null;
  return (
    <Card className="h-full border-border-divider">
      <div className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-2"><h2 className="text-(length:--font-size-lg) font-semibold text-text-main">{action.label}</h2>{action.count && <span className="shrink-0 text-right"><strong className="block text-(length:--font-size-2xl) tabular-nums text-text-brand">{action.count.value ?? '—'}</strong><span className="text-(length:--font-size-sm) text-text-secondary">{action.count.label}</span></span>}</div>
        <p className="flex-1 text-(length:--font-size-sm) text-text-secondary">{action.description}</p>
        <Button variant="outline" rightIcon={<ArrowRightOutlined aria-hidden="true" />} to={action.to}>Mở</Button>
      </div>
    </Card>
  );
}

/**
 * Overview page for a role: quick links to the screens the role uses every day, shown only when the user holds the
 * screen's permission. Since 25/11/2026 it no longer links to the owner dashboard or lists out-of-scope functions
 * (quotes, deposits, MISA e-invoices, profit reports — scope LI).
 */
export const RoleLandingPage: React.FC<RoleLandingPageProps> = ({ title, description, icon, actions }) => (
  <PageContainer>
    <PageHeader title={title} icon={icon} subtitle={description} breadcrumbItems={[title]} />
    <section aria-label="Lối tắt công việc" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {actions.map((action) => <ActionCard key={action.to} action={action} />)}
    </section>
  </PageContainer>
);

/** Sales landing (25/11/2026): live counts of open orders and open deliveries; Sales now lands here after sign-in. */
export const SalesPage: React.FC = () => {
  const canOrders = useHasPermission('sales_order:read'), canDeliveries = useHasPermission('outbound_delivery:read');
  const orders = useExecutionListQuery({ resource: '/sales-orders', page: 1, status: 'OPEN' }, { skip: !canOrders });
  const deliveries = useExecutionListQuery({ resource: '/outbound-deliveries', page: 1, status: 'OPEN' }, { skip: !canDeliveries });
  return (
  <RoleLandingPage
    title="Tổng quan bán hàng"
    description="Lập đơn bán từ chứng từ nguồn, theo dõi giao hàng và tồn khả dụng để báo cho khách."
    icon={<ShoppingOutlined />}
    actions={[
      { label: 'Đơn bán', description: 'Lập đơn bán mới và theo dõi trạng thái các đơn đã lập.', to: '/orders', permission: 'sales_order:read', count: { value: orders.data?.total, label: 'đơn đang mở' } },
      { label: 'Lệnh giao hàng', description: 'Xem lịch và tiến độ giao của từng đơn.', to: '/outbound-deliveries', permission: 'outbound_delivery:read', count: { value: deliveries.data?.total, label: 'lệnh đang mở' } },
      { label: 'Phiếu xuất bán', description: 'Gửi và theo dõi phiếu xuất bán chờ duyệt.', to: '/goods-issues', permission: 'goods_issue:read' },
      { label: 'Tồn kho', description: 'Kiểm tra tồn khả dụng theo sản phẩm, lô và kho trước khi hứa với khách.', to: '/inventory', permission: 'inventory:read' },
      { label: 'Hàng khách trả', description: 'Lập và theo dõi yêu cầu khách trả hàng.', to: '/returns', permission: 'customer_return:read' },
      { label: 'Giao thất bại', description: 'Theo dõi các lần giao không thành công và hàng đã về kho.', to: '/failed-deliveries', permission: 'failed_delivery:read' },
    ]}
  />
  );
};

/** Accountant landing (25/11/2026): the documents an accountant checks every day; receivables stay out of scope (LI-02, LI-03). */
export const AccountantPage: React.FC = () => (
  <RoleLandingPage
    title="Tổng quan kế toán"
    description="Lập đơn mua từ đề nghị nhập hàng đã duyệt, đối chiếu chứng từ ngoài và theo dõi trả hàng."
    icon={<AccountBookOutlined />}
    actions={[
      { label: 'Đề nghị nhập hàng', description: 'Đề nghị đã duyệt đang chờ lập đơn mua.', to: '/replenishments', permission: 'replenishment_request:read' },
      { label: 'Đơn mua hàng', description: 'Lập và theo dõi đơn mua gửi nhà cung cấp.', to: '/purchase-orders', permission: 'purchase_order:read' },
      { label: 'Tham chiếu chứng từ ngoài', description: 'Đối chiếu chứng từ giấy/MISA đã gắn vào đơn và phiếu.', to: '/external-references', permission: 'external_reference:read' },
      { label: 'Trả hàng nhà cung cấp', description: 'Theo dõi đề nghị trả hàng và xác nhận nhà cung cấp.', to: '/supplier-returns', permission: 'supplier_return:read' },
      { label: 'Hàng khách trả', description: 'Xác minh chứng từ khách trả hàng.', to: '/returns', permission: 'customer_return:read' },
      { label: 'Báo cáo mua hàng & nhập hàng', description: 'Đối chiếu đơn mua với hàng đã nhập kho.', to: '/reports/purchase-receipt', permission: 'report:read' },
    ]}
  />
);
