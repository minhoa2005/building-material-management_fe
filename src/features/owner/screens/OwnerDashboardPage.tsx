import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircleOutlined,
  FileDoneOutlined,
  LineChartOutlined,
  RightOutlined,
  RollbackOutlined,
  SlidersOutlined,
  SwapOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog } from '@shared/ui';
import { ownerStore } from '../ownerStore';

export const OwnerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState<string>('T10/26');
  const [quickReviewType, setQuickReviewType] = useState<
    'replenishments' | 'transfers' | 'adjustments' | 'returns' | null
  >(null);

  const metrics = ownerStore.getDashboardMetrics();
  const { pendingApprovals, inventoryWarnings, monthly12Balance } = metrics;

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const selectedMonthData =
    monthly12Balance.find((m) => m.month === selectedMonth) ||
    monthly12Balance[monthly12Balance.length - 1];

  const maxVal = Math.max(
    ...monthly12Balance.flatMap((m) => [m.importVal, m.exportVal, m.stockVal]),
  );

  // Quick Review Data helpers
  const replenishments = ownerStore.getReplenishments().filter((r) => r.status === 'pending');
  const transfers = ownerStore.getTransfers().filter((t) => t.status === 'discrepancy_pending');
  const adjustments = ownerStore.getAdjustments().filter((a) => a.status === 'pending');
  const returns = ownerStore.getSupplierReturns().filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6 p-6">
      {/* Top Banner & Context */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-border-divider/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              Bảng Điều Hành Chủ Cửa Hàng
            </span>
            <span className="text-xs text-text-muted">Cập nhật lúc: 15:30 hôm nay</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Trung Tâm Điều Hành Doanh Nghiệp Gạch Ốp Lát (WMSD)
          </h1>
          <p className="text-xs text-text-secondary">
            Tổng quan 4 quyền phê duyệt độc quyền, cảnh báo rủi ro tồn kho toàn chuỗi và phân tích cân đối xuất - nhập - tồn 12 tháng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<FileDoneOutlined />}
            onClick={() => navigate('/settings/sales-policy')}
          >
            Chính Sách Bán Hàng
          </Button>
          <Button
            variant="outline"
            leftIcon={<LineChartOutlined />}
            onClick={() => navigate('/reports/stock-balance')}
          >
            Báo Cáo Phân Tích
          </Button>
          <Button
            variant="primary"
            onClick={() => navigate('/products/create')}
          >
            + Khai Báo Sản Phẩm Mới
          </Button>
        </div>
      </div>

      {/* KHỐI 1 — VIỆC CẦN DUYỆT (4 THẺ PHÊ DUYỆT ĐỘC QUYỀN) */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
              Khối 1: Nghiệp Vụ Chờ Chủ Cửa Hàng Phê Duyệt Độc Quyền
            </h2>
            <span className="rounded-full bg-status-error/15 px-2 py-0.5 text-[11px] font-bold text-status-error">
              {pendingApprovals.total} việc cần xử lý
            </span>
          </div>
          <span className="text-xs text-text-muted">
            Quyền quyết định cấp cao nhất &bull; Nhấp thẻ để duyệt nhanh hoặc chuyển màn chi tiết
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Thẻ 1: Yêu cầu bổ sung chờ duyệt */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Bổ sung hàng tồn kho
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <CheckCircleOutlined />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-brand">
                  {pendingApprovals.replenishments}
                </span>
                <span className="text-xs text-text-secondary">yêu cầu chờ duyệt</span>
              </div>
              <h3 className="mt-1 text-xs font-bold text-text-main">
                Yêu cầu bổ sung hàng (Kho &rarr; Kế toán)
              </h3>
              <p className="mt-1 text-[11px] text-text-muted">
                Ước tính giá trị: <strong className="text-text-main">450 hộp (~110.2 tr)</strong>
              </p>
            </div>

            <div className="mt-4 pt-2.5 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="link"
                size="sm"
                onClick={() => setQuickReviewType('replenishments')}
                className="!h-auto !min-h-0 !p-0 font-semibold text-xs"
              >
                Duyệt nhanh tại chỗ
              </Button>
              <Link
                to="/replenishments?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-medium"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* Thẻ 2: Chênh lệch chuyển kho chờ xử lý */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Chênh lệch chuyển kho
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <SwapOutlined />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-brand">
                  {pendingApprovals.transfers}
                </span>
                <span className="text-xs text-text-secondary">phiếu chênh lệch</span>
              </div>
              <h3 className="mt-1 text-xs font-bold text-text-main">
                Chênh lệch chuyển kho liên kho
              </h3>
              <p className="mt-1 text-[11px] text-text-muted">
                Giá trị lệch: <strong className="text-status-error">1.881.600 đ (4 hộp vỡ)</strong>
              </p>
            </div>

            <div className="mt-4 pt-2.5 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="link"
                size="sm"
                onClick={() => setQuickReviewType('transfers')}
                className="!h-auto !min-h-0 !p-0 font-semibold text-xs"
              >
                Quyết định xử lý
              </Button>
              <Link
                to="/transfers?tab=discrepancy"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-medium"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* Thẻ 3: Yêu cầu điều chỉnh chờ duyệt */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Điều chỉnh tồn kho
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <SlidersOutlined />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-brand">
                  {pendingApprovals.adjustments}
                </span>
                <span className="text-xs text-text-secondary">yêu cầu điều chỉnh</span>
              </div>
              <h3 className="mt-1 text-xs font-bold text-text-main">
                Điều chỉnh tồn kho sau kiểm kê
              </h3>
              <p className="mt-1 text-[11px] text-text-muted">
                Tổng giá trị ảnh hưởng: <strong className="text-status-error">-2.822.400 đ</strong>
              </p>
            </div>

            <div className="mt-4 pt-2.5 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="link"
                size="sm"
                onClick={() => setQuickReviewType('adjustments')}
                className="!h-auto !min-h-0 !p-0 font-semibold text-xs"
              >
                Gán tài khoản CP
              </Button>
              <Link
                to="/adjustments?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-medium"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* Thẻ 4: Yêu cầu trả hàng NCC chờ duyệt */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Trả hàng nhà cung cấp
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <RollbackOutlined />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-brand">
                  {pendingApprovals.returns}
                </span>
                <span className="text-xs text-text-secondary">yêu cầu xuất trả NCC</span>
              </div>
              <h3 className="mt-1 text-xs font-bold text-text-main">
                Xuất trả hàng lỗi / mẻ cạnh cho NCC
              </h3>
              <p className="mt-1 text-[11px] text-text-muted">
                Giá trị hàng trả: <strong className="text-status-error">12.600.000 đ (Đồng Tâm)</strong>
              </p>
            </div>

            <div className="mt-4 pt-2.5 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="link"
                size="sm"
                onClick={() => setQuickReviewType('returns')}
                className="!h-auto !min-h-0 !p-0 font-semibold text-xs"
              >
                Chọn bù trừ
              </Button>
              <Link
                to="/supplier-returns?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-medium"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* KHỐI 2 & KHỐI 3 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* KHỐI 2 — CẢNH BÁO TỒN KHO & DỊ THƯỜNG */}
        <div className="lg:col-span-5">
          <Card className="h-full border-border-divider">
            <div className="mb-3 flex items-center justify-between border-b border-border-divider/60 pb-3">
              <div className="flex items-center gap-2">
                <WarningOutlined className="text-status-error text-base" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
                  Khối 2: Cảnh Báo Tồn Kho &amp; Dị Thường Hệ Thống
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-text-muted">Bộ lọc tự động</span>
            </div>

            <div className="divide-y divide-border-divider/60 text-xs">
              {/* Dòng 1: SP dưới tồn min */}
              <div className="py-3 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Số SP dưới mức tồn an toàn</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Gạch Taicera 30x60 chạm đáy sau xuất công trình
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-status-error">
                    {inventoryWarnings.lowStockProducts} SKU
                  </span>
                  <Link
                    to="/products?belowMin=true"
                    className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors"
                  >
                    Xem SKU
                  </Link>
                </div>
              </div>

              {/* Dòng 2: Lô lẻ */}
              <div className="py-3 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    <span>Số lô lẻ đang tồn (&lt; {ownerStore.getSalesPolicy().defaultOddLotThreshold} m²)</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Lô lệch tone khó bán lẻ, ưu tiên xả cho công trình nhỏ
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-brand">{inventoryWarnings.oddLotsSqm} m²</span>
                  <Link
                    to="/lots?oddOnly=true"
                    className="rounded bg-brand-light px-2 py-1 text-[11px] font-bold text-brand hover:bg-brand hover:text-white transition-colors"
                  >
                    Xả Lô Lẻ
                  </Link>
                </div>
              </div>

              {/* Dòng 3: Tồn lâu */}
              <div className="py-3 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-text-secondary" />
                    <span>Giá trị hàng tồn lâu (&gt; 180 ngày)</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Nguy cơ ố men vỏ hộp, cần ưu tiên đẩy bán
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-text-main">
                    {formatVND(inventoryWarnings.agingLotsValue)}
                  </span>
                  <Link
                    to="/lots?aging=true"
                    className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-main hover:bg-brand hover:text-white transition-colors border border-border-divider"
                  >
                    Chi Tiết
                  </Link>
                </div>
              </div>

              {/* Dòng 4: Hàng hư hỏng */}
              <div className="py-3 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Giá trị hàng hư hỏng đang lưu giữ</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Chờ duyệt xuất trả NCC hoặc chuyển thanh lý phế liệu
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-status-error">
                    {formatVND(inventoryWarnings.damagedLotsValue)}
                  </span>
                  <Link
                    to="/lots?damaged=true"
                    className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors"
                  >
                    Xử Lý
                  </Link>
                </div>
              </div>

              {/* Dòng 5: Đơn quá hạn giao */}
              <div className="py-3 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Số yêu cầu xuất kho quá ngày giao mong muốn</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Cần đốc thúc xe tải và điều phối thủ kho giao trả
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-status-error">
                    {inventoryWarnings.overdueOrdersCount} đơn
                  </span>
                  <Link
                    to="/transfers"
                    className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-secondary hover:text-brand transition-colors border border-border-divider"
                  >
                    Kiểm Tra
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* KHỐI 3 — MỘT BIỂU ĐỒ DUY NHẤT: NHẬP - XUẤT - TỒN 12 THÁNG */}
        <div className="lg:col-span-7">
          <Card className="h-full border-border-divider">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  Khối 3: Biểu Đồ Giá Trị Nhập - Xuất - Tồn (12 Tháng Gần Nhất)
                </h2>
                <p className="text-[11px] text-text-muted">
                  Đơn vị tính: Triệu VNĐ &bull; Chuẩn phối màu 60-30-10 không dùng nhiều màu hỗn tạp
                </p>
              </div>

              {/* Chú giải */}
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
                  <span className="text-brand">Tồn Kho</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-text-main" />
                  <span className="text-text-main">Nhập Kho</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-text-muted" />
                  <span className="text-text-muted">Xuất Kho</span>
                </div>
              </div>
            </div>

            {/* Khung Biểu Đồ Thanh 12 Tháng */}
            <div className="relative pt-2">
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-56 border-b border-border-divider pb-2">
                {monthly12Balance.map((item) => {
                  const isSelected = item.month === selectedMonth;
                  const stockHeight = Math.round((item.stockVal / maxVal) * 100);
                  const importHeight = Math.round((item.importVal / maxVal) * 100);
                  const exportHeight = Math.round((item.exportVal / maxVal) * 100);

                  return (
                    <div
                      key={item.month}
                      onClick={() => setSelectedMonth(item.month)}
                      className={`group flex flex-col items-center h-full justify-end cursor-pointer p-1 rounded-md transition-all ${
                        isSelected ? 'bg-brand-light/50 border border-brand/40' : 'hover:bg-bg-neutral-pill'
                      }`}
                    >
                      <div className="flex items-end gap-0.5 sm:gap-1 w-full justify-center h-full">
                        {/* Nhập */}
                        <div
                          style={{ height: `${importHeight}%` }}
                          className="w-1.5 sm:w-2 bg-text-main rounded-t-xs"
                          title={`Nhập: ${item.importVal} tr`}
                        />
                        {/* Xuất */}
                        <div
                          style={{ height: `${exportHeight}%` }}
                          className="w-1.5 sm:w-2 bg-text-muted rounded-t-xs"
                          title={`Xuất: ${item.exportVal} tr`}
                        />
                        {/* Tồn */}
                        <div
                          style={{ height: `${stockHeight}%` }}
                          className="w-2 sm:w-3 bg-brand rounded-t-xs"
                          title={`Tồn: ${item.stockVal} tr`}
                        />
                      </div>
                      <span className={`mt-2 text-[10px] font-bold truncate ${isSelected ? 'text-brand' : 'text-text-muted'}`}>
                        {item.month}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Bảng Breakdown chi tiết tháng được chọn */}
              <div className="mt-4 p-3 rounded-lg bg-bg-neutral-pill border border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-3">
                <div>
                  <span className="font-extrabold text-brand uppercase block text-[11px]">
                    Chi Tiết Tháng {selectedMonthData.month}:
                  </span>
                  <div className="flex flex-wrap items-center gap-4 mt-1 font-semibold text-text-main">
                    <span>Nhập kho: <strong>{selectedMonthData.importVal.toLocaleString()} tr</strong></span>
                    <span>Xuất kho: <strong>{selectedMonthData.exportVal.toLocaleString()} tr</strong></span>
                    <span>Tồn kho chốt kỳ: <strong className="text-brand">{selectedMonthData.stockVal.toLocaleString()} tr</strong></span>
                  </div>
                </div>

                <Link
                  to="/reports/stock-balance"
                  className="font-bold text-brand hover:underline flex items-center gap-1 self-start sm:self-auto"
                >
                  Xem Báo Cáo Nhập Xuất Tồn <RightOutlined className="text-[10px]" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* QUICK REVIEW MODAL - DUYỆT TẠI CHỖ TỪ DASHBOARD */}
      <Dialog
        open={Boolean(quickReviewType)}
        onClose={() => setQuickReviewType(null)}
        title={
          quickReviewType === 'replenishments'
            ? 'Duyệt nhanh yêu cầu bổ sung hàng'
            : quickReviewType === 'transfers'
            ? 'Quyết định xử lý chênh lệch chuyển kho'
            : quickReviewType === 'adjustments'
            ? 'Phê duyệt điều chỉnh tồn kho'
            : 'Phê duyệt trả hàng nhà cung cấp'
        }
        width={600}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider w-full">
            <span className="text-xs text-text-muted">
              Nhấp xem toàn bộ chi tiết nếu cần điều chỉnh từng dòng
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setQuickReviewType(null)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (quickReviewType === 'replenishments') navigate('/replenishments');
                  if (quickReviewType === 'transfers') navigate('/transfers');
                  if (quickReviewType === 'adjustments') navigate('/adjustments');
                  if (quickReviewType === 'returns') navigate('/supplier-returns');
                  setQuickReviewType(null);
                }}
              >
                Mở Màn Phê Duyệt Chi Tiết
              </Button>
            </div>
          </div>
        }
      >
        <div className="py-2 text-xs space-y-3">
          {quickReviewType === 'replenishments' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Hiện có <strong>{replenishments.length} yêu cầu</strong> đang chờ Chủ cửa hàng phê duyệt:
              </p>
              {replenishments.map((r) => (
                <div key={r.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{r.code}</span>
                    <p className="text-text-main font-semibold">{r.warehouseName}</p>
                    <p className="text-[11px] text-text-muted">{r.items.length} mặt hàng &bull; {r.createdBy}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuickReviewType(null);
                      navigate(`/replenishments/${r.id}`);
                    }}
                  >
                    Xem &amp; Duyệt
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'transfers' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Phiếu chuyển kho có chênh lệch cần quyết định:
              </p>
              {transfers.map((t) => (
                <div key={t.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{t.code}</span>
                    <p className="text-text-main font-semibold">{t.fromWarehouse} &rarr; {t.toWarehouse}</p>
                    <p className="text-status-error font-semibold">Lệch: {t.discrepancy?.diffQty} hộp ({formatVND(t.discrepancy?.diffValue || 0)})</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuickReviewType(null);
                      navigate('/transfers');
                    }}
                  >
                    Xử lý
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'adjustments' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Yêu cầu điều chỉnh sau kiểm kê chờ chốt tài khoản chi phí:
              </p>
              {adjustments.map((a) => (
                <div key={a.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{a.code}</span>
                    <p className="text-text-main font-semibold">{a.warehouseName}</p>
                    <p className="text-status-error font-semibold">Ảnh hưởng: {formatVND(a.totalImpactValue)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuickReviewType(null);
                      navigate(`/adjustments/${a.id}`);
                    }}
                  >
                    Duyệt
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'returns' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Yêu cầu xuất trả hàng lỗi cho nhà cung cấp:
              </p>
              {returns.map((ret) => (
                <div key={ret.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{ret.code}</span>
                    <p className="text-text-main font-semibold">NCC: {ret.supplierName}</p>
                    <p className="text-status-error font-semibold">Giá trị: {formatVND(ret.returnTotalValue)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuickReviewType(null);
                      navigate('/supplier-returns');
                    }}
                  >
                    Duyệt
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
};
