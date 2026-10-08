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
  PlusOutlined,
  DownOutlined,
  UpOutlined,
  HistoryOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog } from '@shared/ui';
import { ownerStore } from '../ownerStore';

export const OwnerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState<string>('T10/26');
  const [chartUnit, setChartUnit] = useState<'value' | 'volume'>('value');
  const [warningFilter, setWarningFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [expandedWarnings, setExpandedWarnings] = useState<Record<string, boolean>>({
    lowStock: true,
    oddLots: false,
    agingLots: false,
    damagedLots: false,
    overdueOrders: true,
  });
  const [quickReviewType, setQuickReviewType] = useState<
    'replenishments' | 'transfers' | 'adjustments' | 'returns' | null
  >(null);

  const metrics = ownerStore.getDashboardMetrics();
  const { pendingApprovals, inventoryWarnings, monthly12Balance } = metrics;
  const policy = ownerStore.getSalesPolicy();

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const toggleWarning = (key: string) => {
    setExpandedWarnings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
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
      {/* =========================================================================
          TOP BANNER & EXECUTIVE ACTIONS
          ========================================================================= */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-border-divider/60 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              Bảng Điều Hành Chủ Cửa Hàng
            </span>
            <span className="text-xs text-text-muted flex items-center gap-1">
              <ClockCircleOutlined className="text-[11px]" />
              Cập nhật dữ liệu thời gian thực: 15:30 hôm nay
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-text-main">
            Trung Tâm Điều Hành Doanh Nghiệp Gạch Ốp Lát (WMSD)
          </h1>
          <p className="mt-0.5 text-xs text-text-secondary max-w-3xl">
            Bảng điều khiển độc quyền dành cho Chủ cửa hàng: Quản trị 4 quyền phê duyệt trọng yếu, giám sát bất thường tồn kho toàn chuỗi và phân tích cân đối xuất - nhập - tồn 12 tháng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            leftIcon={<PlusOutlined />}
            onClick={() => navigate('/products/create')}
          >
            + Khai Báo Sản Phẩm Mới
          </Button>
        </div>
      </div>

      {/* =========================================================================
          EXECUTIVE KPI METRIC STRIP (4 CHỈ SỐ TRỌNG YẾU TOÀN CHUỖI)
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tổng giá trị tồn kho</span>
            <span className="rounded bg-brand-light px-1.5 py-0.5 text-[10px] font-bold text-brand">+2.8% quý</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">4.450 tr</span>
            <span className="text-xs text-text-muted">VNĐ</span>
          </div>
          <div className="mt-2 border-t border-border-divider/50 pt-2 text-[11px] text-text-secondary flex justify-between">
            <span>Sản lượng lưu kho:</span>
            <strong className="text-text-main">19.850 hộp (~28.650 m²)</strong>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tồn khả dụng bán hàng</span>
            <span className="rounded bg-status-success-light px-1.5 py-0.5 text-[10px] font-bold text-status-success">Khả dụng 84.2%</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">24.120</span>
            <span className="text-xs text-text-muted">m²</span>
          </div>
          <div className="mt-2 border-t border-border-divider/50 pt-2 text-[11px] text-text-secondary flex justify-between">
            <span>Đã giữ cho đơn hàng:</span>
            <strong className="text-brand">4.530 m² (15.8%)</strong>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tỷ lệ lấp đầy mặt bằng</span>
            <span className="rounded bg-bg-neutral-pill px-1.5 py-0.5 text-[10px] font-bold text-text-secondary">Ngưỡng an toàn</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">78.4%</span>
            <span className="text-xs text-text-muted">diện tích</span>
          </div>
          <div className="mt-2 border-t border-border-divider/50 pt-2 text-[11px] text-text-secondary flex justify-between">
            <span>Kho HN (81%) &bull; Kho Đông Anh:</span>
            <strong className="text-text-main">68% lấp đầy</strong>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Độ chính xác kiểm kê (IRA)</span>
            <span className="rounded bg-status-success-light px-1.5 py-0.5 text-[10px] font-bold text-status-success">Đạt chuẩn</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">99.2%</span>
            <span className="text-xs text-text-muted">khớp sổ sách</span>
          </div>
          <div className="mt-2 border-t border-border-divider/50 pt-2 text-[11px] text-text-secondary flex justify-between">
            <span>Lệch chu kỳ gần nhất:</span>
            <strong className="text-status-error">-4 hộp vỡ / 1.440 hộp</strong>
          </div>
        </div>
      </div>

      {/* =========================================================================
          KHỐI 1 — NGHIỆP VỤ CHỜ CHỦ CỬA HÀNG PHÊ DUYỆT ĐỘC QUYỀN (4 THẺ)
          ========================================================================= */}
      <div>
        <div className="mb-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
              Khối 1: Nghiệp Vụ Chờ Chủ Cửa Hàng Phê Duyệt Độc Quyền
            </h2>
            <span className="rounded-full bg-status-error/15 px-2.5 py-0.5 text-[11px] font-black text-status-error">
              {pendingApprovals.total} việc cần xử lý ngay
            </span>
          </div>
          <span className="text-xs text-text-muted">
            Thẩm quyền phê duyệt cấp cao nhất &bull; Duyệt nhanh tại chỗ hoặc bấm xem chi tiết
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* THẺ 1: BỔ SUNG HÀNG */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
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
                Yêu cầu bổ sung kho &rarr; Kế toán lập PO
              </h3>

              {/* Thông tin chi tiết nghiệp vụ trên thẻ */}
              <div className="mt-2.5 rounded-lg bg-bg-neutral-pill/70 p-2.5 text-[11px] space-y-1 border border-border-divider/50">
                <div className="flex justify-between">
                  <span className="text-text-muted">Phiếu đề xuất:</span>
                  <span className="font-mono font-bold text-brand">YCBS-2026-0042</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Kho đề xuất:</span>
                  <span className="font-semibold text-text-main">Kho Hà Nội</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Mặt hàng:</span>
                  <span className="font-semibold text-text-main">Gạch Prime 80x80 &amp; Taicera</span>
                </div>
                <div className="flex justify-between border-t border-border-divider/40 pt-1">
                  <span className="text-text-muted">Quy mô:</span>
                  <strong className="text-brand">450 hộp (~110.2 tr)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickReviewType('replenishments')}
                className="font-semibold text-xs text-brand border-brand/40 hover:bg-brand-light"
              >
                Duyệt nhanh tại chỗ
              </Button>
              <Link
                to="/replenishments?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-bold text-xs"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* THẺ 2: CHÊNH LỆCH CHUYỂN KHO */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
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

              {/* Thông tin chi tiết nghiệp vụ trên thẻ */}
              <div className="mt-2.5 rounded-lg bg-bg-neutral-pill/70 p-2.5 text-[11px] space-y-1 border border-border-divider/50">
                <div className="flex justify-between">
                  <span className="text-text-muted">Phiếu chuyển:</span>
                  <span className="font-mono font-bold text-brand">CK-2026-0105</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Tuyến chuyển:</span>
                  <span className="font-semibold text-text-main truncate max-w-[130px]">Kho HN &rarr; Đông Anh</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Nguyên nhân:</span>
                  <span className="text-status-error font-medium truncate max-w-[130px]">Xe phanh gấp làm đổ vỡ</span>
                </div>
                <div className="flex justify-between border-t border-border-divider/40 pt-1">
                  <span className="text-text-muted">Giá trị lệch:</span>
                  <strong className="text-status-error">1.881.600 đ (4 hộp vỡ)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickReviewType('transfers')}
                className="font-semibold text-xs text-brand border-brand/40 hover:bg-brand-light"
              >
                Quyết định xử lý
              </Button>
              <Link
                to="/transfers"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-bold text-xs"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* THẺ 3: ĐIỀU CHỈNH TỒN KHO */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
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

              {/* Thông tin chi tiết nghiệp vụ trên thẻ */}
              <div className="mt-2.5 rounded-lg bg-bg-neutral-pill/70 p-2.5 text-[11px] space-y-1 border border-border-divider/50">
                <div className="flex justify-between">
                  <span className="text-text-muted">Phiếu đề xuất:</span>
                  <span className="font-mono font-bold text-brand">YCĐC-2026-0027</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Từ đợt kiểm kê:</span>
                  <span className="font-semibold text-text-main">KK-2026-Q3-HN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Định khoản:</span>
                  <span className="font-semibold text-brand truncate max-w-[130px]">TK 632 (Giá vốn hao hụt)</span>
                </div>
                <div className="flex justify-between border-t border-border-divider/40 pt-1">
                  <span className="text-text-muted">Tác động:</span>
                  <strong className="text-status-error">-2.822.400 đ (-6 hộp)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickReviewType('adjustments')}
                className="font-semibold text-xs text-brand border-brand/40 hover:bg-brand-light"
              >
                Gán tài khoản CP
              </Button>
              <Link
                to="/adjustments?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-bold text-xs"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>

          {/* THẺ 4: TRẢ HÀNG NHÀ CUNG CẤP */}
          <div className="relative rounded-xl border border-border-divider bg-white p-4 shadow-xs transition-all hover:border-brand hover:shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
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

              {/* Thông tin chi tiết nghiệp vụ trên thẻ */}
              <div className="mt-2.5 rounded-lg bg-bg-neutral-pill/70 p-2.5 text-[11px] space-y-1 border border-border-divider/50">
                <div className="flex justify-between">
                  <span className="text-text-muted">Phiếu đề xuất:</span>
                  <span className="font-mono font-bold text-brand">YCTH-2026-0018</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Nhà cung cấp:</span>
                  <span className="font-semibold text-text-main truncate max-w-[130px]">CP Đồng Tâm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Phương thức bù:</span>
                  <span className="font-semibold text-brand">Cấn trừ công nợ</span>
                </div>
                <div className="flex justify-between border-t border-border-divider/40 pt-1">
                  <span className="text-text-muted">Giá trị trả:</span>
                  <strong className="text-status-error">12.600.000 đ (36 hộp)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickReviewType('returns')}
                className="font-semibold text-xs text-brand border-brand/40 hover:bg-brand-light"
              >
                Chọn bù trừ
              </Button>
              <Link
                to="/supplier-returns?status=pending"
                className="text-text-muted hover:text-brand flex items-center gap-0.5 font-bold text-xs"
              >
                Xem chi tiết <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          KHỐI 2 (CẢNH BÁO TỒN KHO) & KHỐI 3 (BIỂU ĐỒ 12 THÁNG)
          ========================================================================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* =====================================================================
            KHỐI 2 — CẢNH BÁO TỒN KHO & DỊ THƯỜNG HỆ THỐNG (EXPANDABLE DRILLDOWN)
            ===================================================================== */}
        <div className="lg:col-span-5">
          <Card className="h-full border-border-divider flex flex-col justify-between">
            <div>
              <div className="mb-3 flex items-center justify-between border-b border-border-divider/60 pb-3">
                <div className="flex items-center gap-2">
                  <WarningOutlined className="text-status-error text-base" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
                    Khối 2: Cảnh Báo Tồn Kho &amp; Dị Thường Hệ Thống
                  </h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setWarningFilter('all')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      warningFilter === 'all'
                        ? 'bg-brand text-white'
                        : 'bg-bg-neutral-pill text-text-muted hover:text-text-main'
                    }`}
                  >
                    Tất cả (5)
                  </button>
                  <button
                    onClick={() => setWarningFilter('critical')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      warningFilter === 'critical'
                        ? 'bg-status-error text-white'
                        : 'bg-bg-neutral-pill text-text-muted hover:text-text-main'
                    }`}
                  >
                    Khẩn cấp (3)
                  </button>
                </div>
              </div>

              <div className="divide-y divide-border-divider/60 text-xs">
                {/* -------------------------------------------------------------
                    CẢNH BÁO 1: SP DƯỚI TỒN AN TOÀN
                    ------------------------------------------------------------- */}
                <div className="py-3">
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => toggleWarning('lowStock')}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-text-main">
                        <span className="h-2 w-2 rounded-full bg-status-error" />
                        <span>Số SP dưới mức tồn an toàn</span>
                        <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                      </div>
                      <p className="text-[11px] text-text-muted pl-3.5">
                        Chạm đáy sau các đợt xuất dự án lớn, cần bổ sung gấp
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-status-error">
                        {inventoryWarnings.lowStockProducts} SKU
                      </span>
                      <span className="text-text-muted text-[10px]">
                        {expandedWarnings.lowStock ? <UpOutlined /> : <DownOutlined />}
                      </span>
                    </div>
                  </div>

                  {/* Chi tiết mở rộng khi click */}
                  {expandedWarnings.lowStock && (
                    <div className="mt-2.5 pl-3.5 space-y-2">
                      <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-2">
                        <div className="flex justify-between items-center border-b border-border-divider/40 pb-1.5">
                          <div>
                            <span className="font-bold text-text-main">Gạch Taicera 30x60 Bóng Kiếng</span>
                            <span className="block text-[10px] text-text-muted font-mono">SKU: GK-TC-6060-A1</span>
                          </div>
                          <div className="text-right">
                            <span className="text-status-error font-extrabold block">Tồn: 12.5 m²</span>
                            <span className="text-[10px] text-text-muted">Min: 50 m² (Thiếu -37.5 m²)</span>
                          </div>
                        </div>

                        <div className="flex justify-between items-center">
                          <div>
                            <span className="font-bold text-text-main">Gạch Prime 80x80 Khắc Kim A2</span>
                            <span className="block text-[10px] text-text-muted font-mono">SKU: GK-PRI-8080-A2</span>
                          </div>
                          <div className="text-right">
                            <span className="text-status-error font-extrabold block">Tồn: 420 m²</span>
                            <span className="text-[10px] text-text-muted">Min: 500 m² (Thiếu -80 m²)</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <Link
                          to="/products?belowMin=true"
                          className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors"
                        >
                          Xem danh sách SKU thiếu hàng &rarr;
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------------
                    CẢNH BÁO 2: SỐ LÔ LẺ ĐANG TỒN (< 10 m²)
                    ------------------------------------------------------------- */}
                <div className="py-3">
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => toggleWarning('oddLots')}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-text-main">
                        <span className="h-2 w-2 rounded-full bg-brand" />
                        <span>Số lô lẻ đang tồn (&lt; {policy.defaultOddLotThreshold} m²)</span>
                        <span className="rounded bg-brand-light px-1.5 py-0.2 text-[9px] font-bold text-brand uppercase">Chú ý</span>
                      </div>
                      <p className="text-[11px] text-text-muted pl-3.5">
                        Lô lệch tone khó ghép công trình lớn, ưu tiên xả thợ lẻ
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-brand">{inventoryWarnings.oddLotsSqm} m²</span>
                      <span className="text-text-muted text-[10px]">
                        {expandedWarnings.oddLots ? <UpOutlined /> : <DownOutlined />}
                      </span>
                    </div>
                  </div>

                  {/* Chi tiết mở rộng khi click */}
                  {expandedWarnings.oddLots && (
                    <div className="mt-2.5 pl-3.5 space-y-2">
                      <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-1.5">
                        <div className="flex justify-between items-center text-text-main">
                          <div>
                            <span className="font-mono font-bold text-brand">LOT-PRI-202608-B08</span>
                            <span className="text-text-muted text-[10px] block">Kho Hà Nội &bull; Vị trí K1-A-01-02</span>
                          </div>
                          <span className="font-extrabold text-brand">3.6 m² (2 hộp)</span>
                        </div>
                        <div className="flex justify-between items-center text-text-main border-t border-border-divider/40 pt-1">
                          <div>
                            <span className="font-mono font-bold text-brand">LOT-DT-202605-D02</span>
                            <span className="text-text-muted text-[10px] block">Kho Đông Anh &bull; Vị trí B-02-01</span>
                          </div>
                          <span className="font-extrabold text-brand">4.1 m² (3 hộp)</span>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Link
                          to="/lots?oddOnly=true"
                          className="rounded bg-brand-light px-2 py-1 text-[11px] font-bold text-brand hover:bg-brand hover:text-white transition-colors"
                        >
                          Lập kế hoạch xả lô lẻ &rarr;
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------------
                    CẢNH BÁO 3: GIÁ TRỊ HÀNG TỒN LÂU (> 180 NGÀY)
                    ------------------------------------------------------------- */}
                <div className="py-3">
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => toggleWarning('agingLots')}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-text-main">
                        <span className="h-2 w-2 rounded-full bg-text-secondary" />
                        <span>Giá trị hàng tồn lâu (&gt; {policy.agingInventoryThresholdDays} ngày)</span>
                        <span className="rounded bg-bg-neutral-pill px-1.5 py-0.2 text-[9px] font-bold text-text-secondary uppercase">Cảnh báo</span>
                      </div>
                      <p className="text-[11px] text-text-muted pl-3.5">
                        Nguy cơ ố men vỏ hộp carton, cần áp dụng chiết khấu đẩy bán
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-text-main">
                        {formatVND(inventoryWarnings.agingLotsValue)}
                      </span>
                      <span className="text-text-muted text-[10px]">
                        {expandedWarnings.agingLots ? <UpOutlined /> : <DownOutlined />}
                      </span>
                    </div>
                  </div>

                  {/* Chi tiết mở rộng khi click */}
                  {expandedWarnings.agingLots && (
                    <div className="mt-2.5 pl-3.5 space-y-2">
                      <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px]">
                        <div className="flex justify-between items-center">
                          <div>
                            <span className="font-bold text-text-main">Gạch Granite Viglacera 60x60</span>
                            <span className="text-text-muted text-[10px] block">Lô LOT-VIG-202603-A01 &bull; Đã lưu 210 ngày</span>
                          </div>
                          <span className="font-extrabold text-text-main">79.2 m² (~19.0 tr)</span>
                        </div>
                        <p className="mt-1.5 text-[10px] text-text-muted">
                          Chính sách bán hàng: Cho phép chiết khấu tối đa 15% cho khách mua trọn lô.
                        </p>
                      </div>
                      <div className="flex justify-end">
                        <Link
                          to="/lots?aging=true"
                          className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-main hover:bg-brand hover:text-white transition-colors border border-border-divider"
                        >
                          Xem chi tiết các lô tồn lâu &rarr;
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------------
                    CẢNH BÁO 4: HÀNG HƯ HỎNG ĐANG LƯU GIỮ
                    ------------------------------------------------------------- */}
                <div className="py-3">
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => toggleWarning('damagedLots')}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-text-main">
                        <span className="h-2 w-2 rounded-full bg-status-error" />
                        <span>Giá trị hàng hư hỏng đang lưu giữ</span>
                        <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                      </div>
                      <p className="text-[11px] text-text-muted pl-3.5">
                        Chờ duyệt xuất trả NCC hoặc chuyển thanh lý phế liệu
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-status-error">
                        {formatVND(inventoryWarnings.damagedLotsValue)}
                      </span>
                      <span className="text-text-muted text-[10px]">
                        {expandedWarnings.damagedLots ? <UpOutlined /> : <DownOutlined />}
                      </span>
                    </div>
                  </div>

                  {/* Chi tiết mở rộng khi click */}
                  {expandedWarnings.damagedLots && (
                    <div className="mt-2.5 pl-3.5 space-y-2">
                      <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px]">
                        <div className="flex justify-between items-center">
                          <div>
                            <span className="font-bold text-status-error">20 hộp gạch mẻ men &amp; rạn cạnh</span>
                            <span className="text-text-muted text-[10px] block">Vị trí: Khu hàng lỗi KL-01-01 (Kho Đông Anh)</span>
                          </div>
                          <span className="font-extrabold text-status-error">28.8 m² (~5.0 tr)</span>
                        </div>
                        <p className="mt-1.5 text-[10px] text-text-muted">
                          Đã kiểm kê đối soát, đề xuất xuất thanh lý phế liệu xây dựng hoặc hoàn trả NCC.
                        </p>
                      </div>
                      <div className="flex justify-end">
                        <Link
                          to="/lots?damaged=true"
                          className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors"
                        >
                          Xử lý hàng hư hỏng &rarr;
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------------
                    CẢNH BÁO 5: ĐƠN QUÁ NGÀY GIAO MONG MUỐN
                    ------------------------------------------------------------- */}
                <div className="py-3">
                  <div
                    className="flex items-center justify-between cursor-pointer select-none"
                    onClick={() => toggleWarning('overdueOrders')}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold text-text-main">
                        <span className="h-2 w-2 rounded-full bg-status-error" />
                        <span>Số yêu cầu xuất kho quá ngày giao mong muốn</span>
                        <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                      </div>
                      <p className="text-[11px] text-text-muted pl-3.5">
                        Cần đốc thúc xe tải và điều phối thủ kho giao trả khách
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-status-error">
                        {inventoryWarnings.overdueOrdersCount} đơn
                      </span>
                      <span className="text-text-muted text-[10px]">
                        {expandedWarnings.overdueOrders ? <UpOutlined /> : <DownOutlined />}
                      </span>
                    </div>
                  </div>

                  {/* Chi tiết mở rộng khi click */}
                  {expandedWarnings.overdueOrders && (
                    <div className="mt-2.5 pl-3.5 space-y-2">
                      <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-1.5">
                        <div className="flex justify-between items-center">
                          <div>
                            <span className="font-mono font-bold text-brand">Đơn #XK-0089</span>
                            <span className="text-text-muted text-[10px] block">Dự án Green Park &bull; Trễ 1 ngày</span>
                          </div>
                          <span className="rounded bg-status-error/10 px-1.5 py-0.5 font-bold text-status-error text-[10px]">Chờ xe tải 5T</span>
                        </div>
                        <div className="flex justify-between items-center border-t border-border-divider/40 pt-1">
                          <div>
                            <span className="font-mono font-bold text-brand">Đơn #XK-0092</span>
                            <span className="text-text-muted text-[10px] block">Đại lý An Phát Hải Phòng &bull; Trễ 4 giờ</span>
                          </div>
                          <span className="rounded bg-brand-light px-1.5 py-0.5 font-bold text-brand text-[10px]">Đang đóng pallet</span>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Link
                          to="/transfers"
                          className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-secondary hover:text-brand transition-colors border border-border-divider"
                        >
                          Kiểm tra tiến độ giao hàng &rarr;
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-[11px] text-text-muted">
              <span>Chu kỳ làm mới cảnh báo: <strong>5 phút/lần</strong></span>
              <span className="text-brand font-semibold cursor-pointer hover:underline">Làm mới ngay</span>
            </div>
          </Card>
        </div>

        {/* =====================================================================
            KHỐI 3 — MỘT BIỂU ĐỒ DUY NHẤT: NHẬP - XUẤT - TỒN 12 THÁNG
            ===================================================================== */}
        <div className="lg:col-span-7">
          <Card className="h-full border-border-divider flex flex-col justify-between">
            <div>
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    Khối 3: Biểu Đồ Giá Trị Nhập - Xuất - Tồn (12 Tháng Gần Nhất)
                  </h2>
                  <p className="text-[11px] text-text-muted">
                    Chuẩn phối màu 60-30-10 &bull; Nhấp vào cột tháng để phân tích chi tiết cân đối
                  </p>
                </div>

                {/* Đơn vị hiển thị & Chú giải */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-lg border border-border-divider bg-bg-neutral-pill p-0.5 text-[11px]">
                    <button
                      onClick={() => setChartUnit('value')}
                      className={`px-2 py-0.5 rounded font-bold transition-colors ${
                        chartUnit === 'value'
                          ? 'bg-brand text-white shadow-2xs'
                          : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      Triệu VNĐ
                    </button>
                    <button
                      onClick={() => setChartUnit('volume')}
                      className={`px-2 py-0.5 rounded font-bold transition-colors ${
                        chartUnit === 'volume'
                          ? 'bg-brand text-white shadow-2xs'
                          : 'text-text-muted hover:text-text-main'
                      }`}
                    >
                      Sản Lượng (m²)
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-semibold">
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
                          isSelected ? 'bg-brand-light/50 border border-brand/40 shadow-xs' : 'hover:bg-bg-neutral-pill'
                        }`}
                      >
                        <div className="flex items-end gap-0.5 sm:gap-1 w-full justify-center h-full">
                          {/* Nhập */}
                          <div
                            style={{ height: `${importHeight}%` }}
                            className="w-1.5 sm:w-2 bg-text-main rounded-t-xs transition-all group-hover:opacity-80"
                            title={`Nhập: ${item.importVal} tr`}
                          />
                          {/* Xuất */}
                          <div
                            style={{ height: `${exportHeight}%` }}
                            className="w-1.5 sm:w-2 bg-text-muted rounded-t-xs transition-all group-hover:opacity-80"
                            title={`Xuất: ${item.exportVal} tr`}
                          />
                          {/* Tồn */}
                          <div
                            style={{ height: `${stockHeight}%` }}
                            className="w-2 sm:w-3 bg-brand rounded-t-xs transition-all group-hover:brightness-110"
                            title={`Tồn: ${item.stockVal} tr`}
                          />
                        </div>
                        <span className={`mt-2 text-[10px] font-bold truncate ${isSelected ? 'text-brand underline' : 'text-text-muted'}`}>
                          {item.month}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* BẢNG PHÂN TÍCH CHUYÊN SÂU THÁNG ĐƯỢC CHỌN */}
                <div className="mt-4 p-3.5 rounded-xl bg-bg-neutral-pill border border-border-divider space-y-3">
                  <div className="flex items-center justify-between border-b border-border-divider/50 pb-2">
                    <span className="font-black text-brand uppercase text-xs flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-brand" />
                      Phân Tích Cân Đối Dòng Hàng Tháng {selectedMonthData.month}
                    </span>
                    <span className="text-[11px] text-text-muted">
                      Tỷ lệ tiêu thụ xuất/nhập: <strong className="text-brand">88.1%</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                      <span className="text-[10px] text-text-muted font-bold block uppercase">Giá trị nhập kho</span>
                      <strong className="text-sm font-black text-text-main mt-0.5 block">
                        {chartUnit === 'value'
                          ? `${selectedMonthData.importVal.toLocaleString()} tr`
                          : `${Math.round(selectedMonthData.importVal * 4.2).toLocaleString()} m²`}
                      </strong>
                      <span className="text-[10px] text-status-success font-semibold mt-0.5 block">+11.3% so với T09</span>
                    </div>

                    <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                      <span className="text-[10px] text-text-muted font-bold block uppercase">Giá trị xuất kho</span>
                      <strong className="text-sm font-black text-text-muted mt-0.5 block">
                        {chartUnit === 'value'
                          ? `${selectedMonthData.exportVal.toLocaleString()} tr`
                          : `${Math.round(selectedMonthData.exportVal * 4.2).toLocaleString()} m²`}
                      </strong>
                      <span className="text-[10px] text-brand font-semibold mt-0.5 block">Tiêu thụ ổn định</span>
                    </div>

                    <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                      <span className="text-[10px] text-text-muted font-bold block uppercase">Tồn kho chốt kỳ</span>
                      <strong className="text-sm font-black text-brand mt-0.5 block">
                        {chartUnit === 'value'
                          ? `${selectedMonthData.stockVal.toLocaleString()} tr`
                          : `${Math.round(selectedMonthData.stockVal * 4.2).toLocaleString()} m²`}
                      </strong>
                      <span className="text-[10px] text-text-secondary font-semibold mt-0.5 block">Đúng hạn mức tài chính</span>
                    </div>

                    <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                      <span className="text-[10px] text-text-muted font-bold block uppercase">Vòng quay tồn kho</span>
                      <strong className="text-sm font-black text-text-main mt-0.5 block">4.8 vòng</strong>
                      <span className="text-[10px] text-status-success font-semibold mt-0.5 block">Tối ưu dòng vốn</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <span className="text-[11px] text-text-muted">
                Dữ liệu đồng bộ trực tiếp từ phân hệ Kế toán &amp; Kho hàng
              </span>
              <Link
                to="/reports/stock-balance"
                className="font-bold text-brand hover:underline flex items-center gap-1 text-xs"
              >
                Xem Toàn Bộ Báo Cáo Nhập Xuất Tồn <RightOutlined className="text-[10px]" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* =========================================================================
          KHỐI 4 — NHẬT KÝ QUYẾT ĐỊNH GẦN ĐÂY CỦA CHỦ CỬA HÀNG (AUDIT TRAIL)
          ========================================================================= */}
      <Card className="border-border-divider">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-border-divider/60 gap-2">
          <div className="flex items-center gap-2">
            <HistoryOutlined className="text-brand text-base" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
              Nhật Ký Quyết Định Phê Duyệt Gần Đây Của Chủ Cửa Hàng
            </h2>
          </div>
          <span className="text-xs text-text-muted">Lưu vết kiểm toán 3 quyết định gần nhất</span>
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Action 1 */}
          <div className="p-3 rounded-lg bg-bg-neutral-pill/70 border border-border-divider flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono font-bold text-brand">YCTH-2026-0016</span>
                <span className="text-text-muted">05/10/2026 15:40</span>
              </div>
              <p className="mt-1 font-bold text-text-main">Phê duyệt xuất trả 24 hộp gạch mẻ men</p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Nhà cung cấp: Tổng công ty Viglacera &bull; Bù trừ công nợ tháng 10: <strong>6.200.000 đ</strong>
              </p>
            </div>
            <div className="mt-2 pt-2 border-t border-border-divider/40 flex justify-between items-center text-[11px]">
              <span className="rounded bg-status-success-light px-1.5 py-0.5 font-bold text-status-success">Đã duyệt</span>
              <span className="text-text-muted">Chủ cửa hàng</span>
            </div>
          </div>

          {/* Action 2 */}
          <div className="p-3 rounded-lg bg-bg-neutral-pill/70 border border-border-divider flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono font-bold text-brand">CK-2026-0098</span>
                <span className="text-text-muted">02/10/2026 09:15</span>
              </div>
              <p className="mt-1 font-bold text-text-main">Xử lý chênh lệch chuyển kho liên kho</p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Kho Đông Anh &rarr; Kho Hà Nội: Ghi nhận hao hụt vận chuyển xe tải (-2 hộp Prime 60x60)
              </p>
            </div>
            <div className="mt-2 pt-2 border-t border-border-divider/40 flex justify-between items-center text-[11px]">
              <span className="rounded bg-status-success-light px-1.5 py-0.5 font-bold text-status-success">Đã hoàn tất</span>
              <span className="text-text-muted">Chủ cửa hàng</span>
            </div>
          </div>

          {/* Action 3 */}
          <div className="p-3 rounded-lg bg-bg-neutral-pill/70 border border-border-divider flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono font-bold text-brand">YCBS-2026-0039</span>
                <span className="text-text-muted">30/09/2026 16:30</span>
              </div>
              <p className="mt-1 font-bold text-text-main">Duyệt bổ sung hàng dự án Prime 80x80</p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Kho Đông Anh: Điều chỉnh duyệt 400 hộp (đề xuất 500 hộp) &bull; Chuyển kế toán lập PO
              </p>
            </div>
            <div className="mt-2 pt-2 border-t border-border-divider/40 flex justify-between items-center text-[11px]">
              <span className="rounded bg-status-success-light px-1.5 py-0.5 font-bold text-status-success">Đã duyệt PO</span>
              <span className="text-text-muted">Chủ cửa hàng</span>
            </div>
          </div>
        </div>
      </Card>

      {/* =========================================================================
          QUICK REVIEW MODAL - DUYỆT TẠI CHỖ TỪ DASHBOARD
          ========================================================================= */}
      <Dialog
        open={Boolean(quickReviewType)}
        onClose={() => setQuickReviewType(null)}
        title={
          quickReviewType === 'replenishments'
            ? 'Duyệt nhanh yêu cầu bổ sung hàng tồn kho'
            : quickReviewType === 'transfers'
            ? 'Quyết định xử lý chênh lệch chuyển kho'
            : quickReviewType === 'adjustments'
            ? 'Phê duyệt điều chỉnh tồn kho sau kiểm kê'
            : 'Phê duyệt trả hàng nhà cung cấp'
        }
        width={620}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider w-full">
            <span className="text-xs text-text-muted">
              Nhấp xem toàn bộ chi tiết nếu cần điều chỉnh từng dòng hàng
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
                Hiện có <strong>{replenishments.length} yêu cầu bổ sung</strong> đang chờ Chủ cửa hàng phê duyệt:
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
                Phiếu chuyển kho có chênh lệch cần quyết định phương án:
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
