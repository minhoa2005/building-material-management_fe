import type { FC } from 'react';
import { Outlet } from 'react-router-dom';
import {
  AppstoreOutlined,
  CheckCircleFilled,
  FileProtectOutlined,
  SafetyCertificateOutlined,
  TruckOutlined,
} from '@ant-design/icons';

import { branding } from '@config/branding';

export const AuthLayout: FC = () => (
  <main className="flex min-h-screen w-full overflow-hidden bg-bg-app">
    {/* Left: Ceramic Tile ERP Branding & Highlights */}
    <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#063b35] via-[#094e47] to-[#042421] text-white lg:flex lg:w-1/2 xl:w-7/12">
      {/* Decorative Ceramic Tile Grid Pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage: `
            linear-gradient(to right, #ffffff 1px, transparent 1px),
            linear-gradient(to bottom, #ffffff 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* Decorative glowing gradient orbs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-teal-300/10 blur-3xl" />

      <div className="relative z-10 flex h-full flex-col justify-between p-12 xl:p-16">
        {/* Top Header Badge */}
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-300/30 bg-teal-900/40 px-3.5 py-1.5 backdrop-blur-md">
            <span className="flex h-2 w-2 rounded-full bg-teal-400 animate-pulse" />
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">
              CERATILE ERP • PHÂN HỆ GẠCH & VLXD
            </span>
          </div>

          <div className="mt-8">
            <h1 className="text-3xl font-extrabold leading-snug tracking-tight text-white xl:text-4xl">
              {branding.authHeadline}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-teal-100/80">
              Giải pháp số hóa toàn diện quy trình cung ứng gạch ốp lát: từ dự trù nhà máy,
              quản lý kho theo số lô &amp; tone màu, điều phối vận chuyển đến quản lý công nợ và
              phát hành hóa đơn điện tử.
            </p>
          </div>
        </div>

        {/* Feature Highlights directly mapped to the 42 business functions */}
        <div className="my-8 grid gap-4">
          <div className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm transition-colors hover:bg-white/10">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
              <AppstoreOutlined className="text-xl" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Kiểm soát Xuất - Nhập theo Số Lô &amp; Mã Màu (Tone)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-teal-100/70">
                Tự động cảnh báo và ưu tiên xuất cùng số lô, kích thước; ngăn ngừa tuyệt đối
                tình trạng lệch sắc độ màu gạch lát nền và ốp tường cho công trình.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm transition-colors hover:bg-white/10">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
              <TruckOutlined className="text-xl" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Tồn khả dụng &amp; Điều phối Đội xe Giao nhận
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-teal-100/70">
                Tính toán lượng tồn kho thực tế, đơn hàng NCC đang vận chuyển về và các đợt giao
                chia nhỏ cho từng công trình khách hàng kèm biên bản ký nhận ảnh.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm transition-colors hover:bg-white/10">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300">
              <FileProtectOutlined className="text-xl" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Đối chiếu Công nợ &amp; Tích hợp Hóa đơn Điện tử
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-teal-100/70">
                Tự động đối soát công nợ phải thu của khách và phải trả NCC, theo dõi lái xe nộp
                tiền mặt và hỗ trợ xuất dữ liệu hóa đơn điện tử MISA meInvoice.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Trust Indicators & Copyright */}
        <div>
          <div className="mb-6 flex flex-wrap items-center gap-6 border-t border-white/10 pt-6 text-xs text-teal-100/75">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircleFilled className="text-teal-400" /> 42 Phân hệ Nghiệp vụ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircleFilled className="text-teal-400" /> Xuất kho chuẩn Lô (Lot/Batch)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <SafetyCertificateOutlined className="text-teal-400" /> Bảo mật &amp; Phân quyền
            </span>
          </div>

          <p className="text-xs text-white/50">
            &copy; {new Date().getFullYear()} {branding.copyrightHolder}. Bảo lưu mọi quyền lợi.
          </p>
        </div>
      </div>
    </div>

    {/* Right: Login Form Container */}
    <div className="relative flex w-full items-center justify-center bg-bg-card p-6 sm:p-10 lg:w-1/2 lg:p-16 xl:w-5/12">
      <div className="w-full max-w-[440px]">
        <Outlet />
      </div>
    </div>
  </main>
);
