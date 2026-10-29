import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnApprovalCardProps {
  order: SupplierReturnOrder;
}

export const SupplierReturnApprovalCard: React.FC<SupplierReturnApprovalCardProps> = ({ order }) => {
  const getCompensationLabel = (type?: string) => {
    switch (type) {
      case 'refund':
        return 'Hoàn tiền trực tiếp';
      case 'exchange':
        return 'Đổi hàng mới bù trừ';
      case 'debt_deduction':
      default:
        return 'Cấn trừ vào công nợ mua hàng';
    }
  };

  return (
    <Card className="border-border-divider bg-white p-5 rounded-xl shadow-2xs space-y-4">
      <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
        <div className="flex items-center gap-2">
          <SafetyCertificateOutlined className="text-brand text-base" />
          <h2 className="text-base font-bold text-text-main m-0">
            Kết Quả Thẩm Định & Phê Duyệt (UC-100)
          </h2>
        </div>
      </div>

      {/* Case 1: Approved or Completed */}
      {(order.status === 'approved' || order.status === 'completed') && (
        <div className="space-y-4 text-xs">
          <div className="bg-status-success/5 border border-status-success/20 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircleOutlined className="text-status-success text-base" />
              <span className="font-bold text-sm text-status-success">
                Đã Phê Duyệt Trả Hàng NCC
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-status-success/20">
              <div>
                <span className="text-text-secondary block mb-0.5">Người phê duyệt:</span>
                <span className="font-semibold text-text-main">
                  {order.approvedBy || 'Chủ cửa hàng Trần Văn Minh'}
                </span>
              </div>
              <div>
                <span className="text-text-secondary block mb-0.5">Thời gian duyệt:</span>
                <span className="font-medium text-text-main">
                  {order.approvedAt || order.createdAt}
                </span>
              </div>
              <div>
                <span className="text-text-secondary block mb-0.5">Phương thức bồi hoàn:</span>
                <Tag className="rounded-full bg-brand-light text-brand border-border-brand/40 font-semibold px-2.5 py-0.5">
                  <DollarOutlined className="mr-1" />
                  {getCompensationLabel(order.compensationType)}
                </Tag>
              </div>
            </div>

            {order.penaltyApplied && (
              <div className="p-2.5 bg-status-warning/10 border border-status-warning/30 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <span className="text-status-warning font-semibold">
                  <WarningOutlined className="mr-1" />
                  Áp dụng phạt 5% do tỉ lệ lỗi ({order.supplierDefectRate90d}%) vượt ngưỡng 2%:
                </span>
                <span className="font-mono font-bold text-text-main">
                  + {formatCurrency(order.penaltyAmount || 0)}
                </span>
              </div>
            )}

            {order.finalSettlementValue !== undefined && (
              <div className="pt-2 border-t border-status-success/20 flex justify-between items-center">
                <span className="text-text-secondary font-semibold">
                  Giá trị quyết toán bồi hoàn cuối cùng:
                </span>
                <span className="font-mono text-base font-black text-status-success">
                  {formatCurrency(order.finalSettlementValue)}
                </span>
              </div>
            )}

            {order.approvalNotes && (
              <div className="pt-2 border-t border-status-success/20">
                <span className="text-text-secondary block mb-0.5 font-semibold">
                  Ghi chú phê duyệt của Chủ cửa hàng:
                </span>
                <p className="text-text-main m-0 italic bg-white/80 p-2 rounded border border-border-divider/40">
                  {order.approvalNotes}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Case 2: Rejected */}
      {order.status === 'rejected' && (
        <div className="bg-status-error/5 border border-status-error/20 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <CloseCircleOutlined className="text-status-error text-base" />
            <span className="font-bold text-sm text-status-error">
              Yêu Cầu Đã Bị Từ Chối Phê Duyệt
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-status-error/20">
            <div>
              <span className="text-text-secondary block mb-0.5">Người từ chối:</span>
              <span className="font-semibold text-text-main">
                {order.rejectedBy || 'Chủ cửa hàng Trần Văn Minh'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Thời gian từ chối:</span>
              <span className="font-medium text-text-main">
                {order.rejectedAt || order.createdAt}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-status-error/20">
            <span className="text-status-error font-semibold block mb-1">
              Lý do từ chối yêu cầu:
            </span>
            <p className="text-text-main bg-white/90 p-2.5 rounded border border-status-error/30 m-0 font-medium">
              {order.rejectionReason || 'Không đủ căn cứ kiểm định KCS để yêu cầu đối tác đổi trả.'}
            </p>
          </div>
        </div>
      )}

      {/* Case 3: Pending */}
      {order.status === 'pending' && (
        <div className="bg-status-warning/5 border border-status-warning/20 rounded-xl p-4 flex items-center gap-3 text-xs">
          <ClockCircleOutlined className="text-status-warning text-lg shrink-0" />
          <div>
            <span className="font-bold text-text-main block">
              Đang chờ Chủ cửa hàng thẩm định và phê duyệt (UC-100)
            </span>
            <span className="text-text-secondary">
              Hồ sơ đã được kế toán lập và chuyển sang hàng đợi duyệt. Chủ cửa hàng có thẩm quyền
              chỉnh sửa số lượng duyệt và lựa chọn hình thức bồi hoàn.
            </span>
          </div>
        </div>
      )}

      {/* Case 4: Draft */}
      {order.status === 'draft' && (
        <div className="bg-bg-neutral/80 border border-border-divider rounded-xl p-4 flex items-center gap-3 text-xs">
          <ClockCircleOutlined className="text-text-muted text-lg shrink-0" />
          <div>
            <span className="font-bold text-text-main block">Hồ sơ đang ở trạng thái Nháp</span>
            <span className="text-text-secondary">
              Kế toán có thể chỉnh sửa lại danh sách mặt hàng, số lượng hoặc bấm "Gửi duyệt" để chuyển
              hồ sơ tới Chủ cửa hàng.
            </span>
          </div>
        </div>
      )}
    </Card>
  );
};

