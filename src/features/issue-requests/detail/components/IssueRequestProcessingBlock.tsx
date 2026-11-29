import React from 'react';
import { Link } from 'react-router-dom';
import {
  AuditOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  RightOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestProcessingBlockProps {
  request: IssueRequest;
  userRole?: string;
}

export const IssueRequestProcessingBlock: React.FC<IssueRequestProcessingBlockProps> = React.memo(
  ({ request, userRole }) => {
    // Only show if there is processing info or special reasons
    const hasProcessingInfo =
      request.status !== 'draft' ||
      Boolean(request.returnToSalesReason) ||
      Boolean(request.cancelReason);

    if (!hasProcessingInfo) return null;

    const isWarehouse = userRole === 'warehouse' || userRole === 'inventory';

    return (
      <Card className="border-border-divider bg-bg-main shadow-2xs">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border-divider/50 pb-3">
            <div className="flex items-center gap-2">
              <AuditOutlined className="text-brand" />
              <h2 className="text-sm font-bold text-text-main">
                Trạng Thái Xử Lý Kho & Điều Phối
              </h2>
            </div>
            {request.status !== 'draft' && request.status !== 'cancelled' && (
              <Link
                to={`/issue-requests/${request.id}/picking`}
                className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
              >
                {isWarehouse ? 'Vào màn hình soạn hàng kho' : 'Xem tiến trình soạn hàng (M-N34)'}{' '}
                <RightOutlined className="text-(length:--font-size-sm)" />
              </Link>
            )}
          </div>

          {/* Returned to Sales alert banner */}
          {request.returnToSalesReason && (
            <div className="rounded-md border border-status-warning/40 bg-status-warning/10 p-4 text-xs text-status-warning">
              <div className="flex items-start gap-2">
                <WarningOutlined className="mt-0.5 shrink-0 text-base" />
                <div className="space-y-1">
                  <strong className="font-bold block text-sm">
                    Kho vận đã trả yêu cầu về Bán hàng để điều chỉnh:
                  </strong>
                  <p className="font-medium text-text-main leading-relaxed">
                    "{request.returnToSalesReason}"
                  </p>
                  <p className="text-(length:--font-size-sm) text-text-muted mt-1">
                    * Vui lòng kiểm tra lại số lượng hoặc chọn kho xuất thay thế trước khi gửi lại yêu cầu.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Cancelled reason banner */}
          {request.cancelReason && (
            <div className="rounded-md border border-status-error/40 bg-status-error/10 p-4 text-xs text-status-error">
              <div className="flex items-start gap-2">
                <ExclamationCircleOutlined className="mt-0.5 shrink-0 text-base" />
                <div className="space-y-1">
                  <strong className="font-bold block text-sm">
                    Yêu cầu xuất kho đã bị huỷ bỏ:
                  </strong>
                  <p className="font-medium text-text-main leading-relaxed">
                    Lý do: "{request.cancelReason}"
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Details grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-text-muted flex items-center gap-1">
                <UserOutlined /> Thủ kho phụ trách soạn:
              </span>
              <strong className="block text-text-main font-semibold">
                {request.pickerName || (
                  <span className="font-normal text-text-muted italic">Chưa tiếp nhận</span>
                )}
              </strong>
            </div>

            <div className="space-y-1">
              <span className="text-text-muted flex items-center gap-1">
                <ClockCircleOutlined /> Thời gian nhận soạn:
              </span>
              <strong className="block text-text-main font-mono">
                {request.pickingStartedAt || (
                  <span className="font-normal text-text-muted italic">—</span>
                )}
              </strong>
            </div>

            <div className="space-y-1">
              <span className="text-text-muted flex items-center gap-1">
                <ClockCircleOutlined /> Hoàn thành xuất kho:
              </span>
              <strong className="block text-text-main font-mono">
                {request.pickingCompletedAt || (
                  <span className="font-normal text-text-muted italic">—</span>
                )}
              </strong>
            </div>
          </div>
        </div>
      </Card>
    );
  },
);

IssueRequestProcessingBlock.displayName = 'IssueRequestProcessingBlock';

