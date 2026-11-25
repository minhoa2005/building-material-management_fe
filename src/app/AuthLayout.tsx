import type { FC } from 'react';
import { Outlet } from 'react-router-dom';

import { branding } from '@config/branding';

export const AuthLayout: FC = () => (
  <main className="flex min-h-screen w-full overflow-hidden bg-bg-app">
    {/* Left: product summary */}
    <div className="hidden flex-col justify-between bg-brand text-white lg:flex lg:w-1/2 xl:w-7/12">
      <div className="flex h-full flex-col justify-between p-12 xl:p-16">
        <div>
          <p className="text-sm font-medium text-white/80">Tân Thương, phân hệ gạch và vật liệu xây dựng</p>

          <div className="mt-8">
            <h1 className="text-3xl font-bold leading-tight text-white xl:text-4xl">
              {branding.authHeadline}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">
              Quản lý kho gạch ốp lát theo lô và tone màu: mua hàng và nhận từng phần, kiểm hàng khi nhận,
              tồn theo vị trí, chuyển kho, bán hàng và giao nhiều đợt, hàng lỗi và trả hàng, kiểm kê.
            </p>
          </div>
        </div>

        {/* Highlights follow the project scope FE-01…FE-09 (rewritten 25/11/2026: no receivables, cash or MISA e-invoices, scope LI-02…LI-04). */}
        <ul className="my-8 divide-y divide-white/15 border-y border-white/15">
          <li className="py-5">
            <h2 className="text-base font-semibold text-white">Nhập, xuất theo lô và tone màu</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              Truy vết từng lô gạch từ phiếu nhập tới phiếu xuất, giữ hàng cùng lô và cỡ cho một công trình
              để tránh lệch màu.
            </p>
          </li>
          <li className="py-5">
            <h2 className="text-base font-semibold text-white">Tồn khả dụng và giao hàng nhiều đợt</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              Xem tồn theo kho, vị trí và chất lượng; lập lịch giao từng đợt cho đơn bán, soạn hàng và
              xác nhận khách nhận.
            </p>
          </li>
          <li className="py-5">
            <h2 className="text-base font-semibold text-white">Kiểm kê, hàng lỗi và trả hàng</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              Kiểm kê theo kế hoạch, duyệt chênh lệch, xử lý hàng lỗi, nhận hàng khách trả và trả nhà cung cấp,
              có nhật ký cho từng thao tác.
            </p>
          </li>
        </ul>

        <div>
          <p className="mb-4 text-sm text-white/80">
            5 vai trò, phân quyền theo kho. Truy vết theo lô. Nhật ký thao tác.
          </p>
          <p className="text-sm text-white/60">
            &copy; {new Date().getFullYear()} {branding.copyrightHolder}. Bảo lưu mọi quyền lợi.
          </p>
        </div>
      </div>
    </div>

    {/* Right: Login Form Container */}
    <div className="relative flex w-full items-center justify-center bg-bg-card p-6 sm:p-10 lg:w-1/2 lg:p-16 xl:w-5/12">
      <div className="w-full max-w-110">
        <Outlet />
      </div>
    </div>
  </main>
);
