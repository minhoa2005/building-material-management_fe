import React from 'react';
import { ArrowRightOutlined, HistoryOutlined } from '@ant-design/icons';
import { Card } from '@shared/ui';
import { formatCurrency, VND_ONLY } from '@shared/lib';

export const RecentDecisionsAuditBlock: React.FC = React.memo(() => {
  return (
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
              Nhà cung cấp: Tổng công ty Viglacera &bull; Bù trừ công nợ tháng 10: <strong>{formatCurrency(6200000, undefined, VND_ONLY)}</strong>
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
            <p className="text-[11px] text-text-secondary mt-0.5 flex items-center">
              Kho Đông Anh <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> Kho Hà Nội: Ghi nhận hao hụt vận chuyển xe tải (-2 hộp Prime 60x60)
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
  );
});

RecentDecisionsAuditBlock.displayName = 'RecentDecisionsAuditBlock';
