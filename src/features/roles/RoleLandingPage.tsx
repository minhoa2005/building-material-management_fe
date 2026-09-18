import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AccountBookOutlined,
  ArrowRightOutlined,
  CrownOutlined,
  InboxOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import { Button, Card } from '@shared/ui';

export interface RoleLandingPageProps {
  roleId: 'sales' | 'warehouse' | 'accountant';
  roleName: string;
  roleTitle: string;
  description: string;
  functionsList: string[];
}

export const RoleLandingPage: React.FC<RoleLandingPageProps> = ({
  roleId,
  roleName,
  roleTitle,
  description,
  functionsList,
}) => {
  const navigate = useNavigate();

  const getRoleIcon = () => {
    switch (roleId) {
      case 'sales':
        return <ShoppingOutlined className="text-4xl text-emerald-500" />;
      case 'warehouse':
        return <InboxOutlined className="text-4xl text-blue-500" />;
      case 'accountant':
        return <AccountBookOutlined className="text-4xl text-purple-500" />;
      default:
        return <CrownOutlined className="text-4xl text-amber-500" />;
    }
  };

  return (
    <div className="mx-auto max-w-4xl p-8 space-y-6">
      <Card className="border-border-divider p-6">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-bg-app border border-border-divider shadow-xs">
            {getRoleIcon()}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <div className="inline-block rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand-dark mb-2">
              Phân Hệ Nghiệp Vụ: {roleTitle}
            </div>
            <h1 className="text-2xl font-black text-text-main">{roleName}</h1>
            <p className="mt-1 text-xs text-text-secondary">{description}</p>
          </div>
          <Button
            variant="primary"
            rightIcon={<ArrowRightOutlined />}
            onClick={() => navigate('/owner')}
          >
            Mở Màn Hình Chủ Cửa Hàng
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Các chức năng phân quyền cho vai trò này" className="border-border-divider">
          <ul className="space-y-2 text-xs text-text-secondary">
            {functionsList.map((fn, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-light text-[10px] font-bold text-brand-dark">
                  {idx + 1}
                </span>
                <span>{fn}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Ghi chú điều hành" className="border-border-divider">
          <div className="space-y-3 text-xs text-text-secondary">
            <p>
              Hệ thống <strong>CERATILE ERP</strong> hỗ trợ phân quyền chi tiết cho 4 vai trò. Màn
              hình dành cho <strong>Chủ Cửa Hàng</strong> hiện đã được tích hợp đầy đủ dữ liệu tổng
              quan bao quát toàn bộ quy trình.
            </p>
            <div className="rounded-lg bg-bg-app p-3 border border-border-divider text-[11px]">
              <p className="font-semibold text-text-main mb-1">Thao tác nhanh:</p>
              <p>
                Để xem báo cáo tài chính, quản lý tồn kho theo lô, cảnh báo tone màu và công nợ tổng
                thể, bạn có thể chuyển ngay sang giao diện điều hành của Chủ Cửa Hàng.
              </p>
            </div>
            <Button
              variant="outline"
              className="w-full"
              leftIcon={<CrownOutlined />}
              onClick={() => navigate('/owner')}
            >
              Truy cập Dashboard Chủ Cửa Hàng (/owner)
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export const SalesPage: React.FC = () => (
  <RoleLandingPage
    roleId="sales"
    roleName="Phân Hệ Nhân Viên Bán Hàng"
    roleTitle="Kinh Doanh"
    description="Tạo báo giá, đơn bán hàng, theo dõi tiền cọc và lịch giao nhiều lần cho công trình."
    functionsList={[
      'Quản lý báo giá & đàm phán giá thương lượng (Chức năng 10)',
      'Lập đơn bán hàng gồm nhiều mặt hàng (Chức năng 11)',
      'Kế hoạch giao hàng chia thành nhiều đợt (Chức năng 12)',
      'Theo dõi tiền đặt cọc & công nợ khách hàng (Chức năng 19)',
      'Báo cáo doanh số bán theo khách và sản phẩm (Chức năng 23)',
    ]}
  />
);

export const WarehousePage: React.FC = () => (
  <RoleLandingPage
    roleId="warehouse"
    roleName="Phân Hệ Thủ Kho & Điều Phối"
    roleTitle="Kho Vận"
    description="Kiểm đếm hàng nhập từ nhà máy, quản lý số lô, mã màu, chuẩn bị xuất kho và điều phối xe."
    functionsList={[
      'Quản lý nhập kho theo mã hàng, số lô & mã màu (Chức năng 7)',
      'Theo dõi tồn kho thực tế & tồn khả dụng (Chức năng 8)',
      'Kiểm kê và điều chỉnh chênh lệch kho (Chức năng 9)',
      'Lập phiếu xuất kho & cảnh báo khi xuất khác lô (Chức năng 13)',
      'Quản lý giao nhận hàng nhập từ xe nhà máy (Chức năng 6)',
    ]}
  />
);

export const AccountantPage: React.FC = () => (
  <RoleLandingPage
    roleId="accountant"
    roleName="Phân Hệ Kế Toán Công Nợ"
    roleTitle="Kế Toán"
    description="Theo dõi công nợ 2 chiều (khách hàng & nhà cung cấp), tiền thu từ lái xe và hóa đơn điện tử MISA."
    functionsList={[
      'Quản lý công nợ nhà cung cấp & đối chiếu (Chức năng 18)',
      'Quản lý công nợ khách hàng & thanh toán (Chức năng 19, 20)',
      'Ghi nhận hóa đơn nhập VAT nhà cung cấp (Chức năng 16)',
      'Xuất dữ liệu hóa đơn điện tử MISA meInvoice (Chức năng 17)',
      'Báo cáo lợi nhuận gộp & giá vốn bình quân (Chức năng 21, 25)',
    ]}
  />
);

