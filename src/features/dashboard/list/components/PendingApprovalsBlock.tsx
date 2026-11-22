import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  RightOutlined,
  RollbackOutlined,
  SlidersOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';
import { formatCurrency, formatQuantity, VND_ONLY } from '@shared/lib';

export interface PendingApprovalsBlockProps {
  pendingApprovals: {
    total: number;
    replenishments: number;
    transfers: number;
    adjustments: number;
    returns: number;
  };
  onQuickReview: (type: 'replenishments' | 'transfers' | 'adjustments' | 'returns') => void;
}

export const PendingApprovalsBlock: React.FC<PendingApprovalsBlockProps> = React.memo(
  ({ pendingApprovals, onQuickReview }) => {
    return (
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
              <h3 className="mt-1 text-xs font-bold text-text-main flex items-center">
                Yêu cầu bổ sung kho <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> Kế toán lập PO
              </h3>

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
                  <strong className="text-brand">450 hộp (~110,2 triệu VNĐ)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuickReview('replenishments')}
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

              <div className="mt-2.5 rounded-lg bg-bg-neutral-pill/70 p-2.5 text-[11px] space-y-1 border border-border-divider/50">
                <div className="flex justify-between">
                  <span className="text-text-muted">Phiếu chuyển:</span>
                  <span className="font-mono font-bold text-brand">CK-2026-0105</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Tuyến chuyển:</span>
                  <span className="font-semibold text-text-main truncate max-w-[130px] inline-flex items-center">
                    Kho HN <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> Đông Anh
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Nguyên nhân:</span>
                  <span className="text-status-error font-medium truncate max-w-[130px]">Xe phanh gấp làm đổ vỡ</span>
                </div>
                <div className="flex justify-between border-t border-border-divider/40 pt-1">
                  <span className="text-text-muted">Giá trị lệch:</span>
                  <strong className="text-status-error">{formatCurrency(1881600, undefined, VND_ONLY)} ({formatQuantity(4, 'hộp')} vỡ)</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuickReview('transfers')}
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
                  <strong className="text-status-error">{formatCurrency(-2822400, undefined, VND_ONLY)} ({formatQuantity(-6, 'hộp')})</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuickReview('adjustments')}
                className="font-semibold text-xs text-brand border-brand/40 hover:bg-brand-light"
              >
                Gán tài khoản CP
              </Button>
              <Link
                to="/adjustments"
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
                  <strong className="text-status-error">{formatCurrency(12600000, undefined, VND_ONLY)} ({formatQuantity(36, 'hộp')})</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onQuickReview('returns')}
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
    );
  },
);

PendingApprovalsBlock.displayName = 'PendingApprovalsBlock';
