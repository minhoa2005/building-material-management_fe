import React from 'react';
import {
  CalendarOutlined,
  EnvironmentOutlined,
  HomeOutlined,
  PhoneOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestGeneralBlockProps {
  request: IssueRequest;
}

export const IssueRequestGeneralBlock: React.FC<IssueRequestGeneralBlockProps> = React.memo(
  ({ request }) => {
    return (
      <Card className="border-border-divider bg-bg-main shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Col 1: Customer */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider block flex items-center gap-1.5">
              <UserOutlined className="text-brand" /> Khách hàng & Liên hệ
            </span>
            <div className="font-bold text-sm text-text-main">
              {request.customerName}
            </div>
            <div className="text-xs text-text-secondary flex items-center gap-1">
              <PhoneOutlined className="text-text-muted" />
              <a
                href={`tel:${request.customerPhone}`}
                className="text-brand hover:underline font-mono"
              >
                {request.customerPhone}
              </a>
            </div>
          </div>

          {/* Col 2: Delivery address */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider block flex items-center gap-1.5">
              <EnvironmentOutlined className="text-brand" /> Địa chỉ giao / Công trình
            </span>
            <p className="text-xs text-text-main font-medium leading-relaxed">
              {request.deliveryAddress || 'Nhận trực tiếp tại bãi kho'}
            </p>
          </div>

          {/* Col 3: Warehouse & Method */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider block flex items-center gap-1.5">
              <HomeOutlined className="text-brand" /> Kho xuất & Hình thức
            </span>
            <div className="text-xs font-bold text-text-main">
              {request.warehouseName}
            </div>
            <div className="text-xs text-text-muted">
              Hình thức: <span className="text-text-main font-medium">{request.deliveryMethod === 'delivery' ? 'Giao tận nơi' : 'Khách tự điều xe lấy'}</span>
            </div>
          </div>

          {/* Col 4: Dates & Priority */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider block flex items-center gap-1.5">
              <CalendarOutlined className="text-brand" /> Kế hoạch giao hàng
            </span>
            <div className="text-xs text-text-main">
              Ngày giao mong muốn:{' '}
              <strong className="text-brand font-mono text-sm">{request.deliveryDate}</strong>
            </div>
            <div className="text-xs text-text-muted">
              Mức ưu tiên:{' '}
              <span
                className={`font-semibold ${
                  request.priority === 'urgent'
                    ? 'text-status-warning'
                    : 'text-text-main'
                }`}
              >
                {request.priority === 'urgent' ? 'Gấp / Khẩn cấp' : 'Tiêu chuẩn'}
              </span>
            </div>
          </div>
        </div>

        {/* Notes banner if present */}
        {request.notes && (
          <div className="mt-4 pt-3 border-t border-border-divider/50 text-xs text-text-muted flex items-start gap-2">
            <strong className="text-text-main shrink-0">Ghi chú giao hàng:</strong>
            <span className="italic">{request.notes}</span>
          </div>
        )}
      </Card>
    );
  },
);

IssueRequestGeneralBlock.displayName = 'IssueRequestGeneralBlock';

