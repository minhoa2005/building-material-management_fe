import React from 'react';

export const ExecutiveKpiStrip: React.FC = React.memo(() => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Metric 1 */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between text-xs text-text-muted">
          <span className="font-semibold uppercase tracking-wider text-[11px]">Tổng giá trị tồn kho</span>
          <span className="rounded bg-brand-light px-1.5 py-0.5 text-[10px] font-bold text-brand">+2.8% quý</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand">4.450 triệu</span>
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
  );
});

ExecutiveKpiStrip.displayName = 'ExecutiveKpiStrip';
