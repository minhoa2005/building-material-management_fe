import React from 'react';
import {
  CalendarOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  HomeOutlined,
  PhoneOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Card, Input } from '@shared/ui';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';

interface IssueRequestPickingGeneralCardProps {
  request: IssueRequest;
  pickerName: string;
  onPickerNameChange: (val: string) => void;
  assignedLinesCount: number;
  totalLines: number;
  totalAssignedBoxes: number;
  totalRequiredBoxes: number;
  progressPercent: number;
  isFullyAssigned: boolean;
  onAutoSuggestAll: () => void;
  isEditable: boolean;
}

export const IssueRequestPickingGeneralCard: React.FC<IssueRequestPickingGeneralCardProps> = React.memo(({
  request,
  pickerName,
  onPickerNameChange,
  assignedLinesCount,
  totalLines,
  totalAssignedBoxes,
  totalRequiredBoxes,
  progressPercent,
  isFullyAssigned,
  onAutoSuggestAll,
  isEditable,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Col 1 & 2: Thông tin yêu cầu xuất kho */}
      <Card className="lg:col-span-2 rounded-xl border border-border-default bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Khách hàng & SĐT */}
          <div className="space-y-1">
            <span className="font-semibold text-text-muted flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <UserOutlined className="text-brand-primary" /> Khách hàng & Liên hệ
            </span>
            <div className="font-bold text-text-primary text-sm">
              {request.customerName}
            </div>
            <div className="text-text-secondary flex items-center gap-1">
              <PhoneOutlined className="text-text-muted" />
              <span className="font-mono text-brand-primary font-medium">
                {request.customerPhone}
              </span>
            </div>
          </div>

          {/* Địa chỉ giao hàng */}
          <div className="space-y-1">
            <span className="font-semibold text-text-muted flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <EnvironmentOutlined className="text-brand-primary" /> Địa chỉ giao nhận
            </span>
            <div className="font-medium text-text-primary">
              {request.deliveryAddress || 'Nhận trực tiếp tại bãi kho'}
            </div>
            <div className="text-text-muted">
              Hình thức:{' '}
              <strong className="text-text-secondary">
                {request.deliveryMethod === 'delivery'
                  ? 'Vận chuyển tận nơi'
                  : 'Khách tự điều xe lấy tại kho'}
              </strong>
            </div>
          </div>

          {/* Kho xuất & Ngày hẹn */}
          <div className="space-y-1 pt-2 border-t border-border-default">
            <span className="font-semibold text-text-muted flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <HomeOutlined className="text-brand-primary" /> Kho xuất hàng
            </span>
            <div className="font-semibold text-text-primary">
              {request.warehouseName}
            </div>
            {request.notes && (
              <p className="text-text-muted italic truncate">
                Ghi chú: {request.notes}
              </p>
            )}
          </div>

          {/* Ngày hẹn giao */}
          <div className="space-y-1 pt-2 border-t border-border-default">
            <span className="font-semibold text-text-muted flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <CalendarOutlined className="text-brand-primary" /> Thời hạn bàn giao
            </span>
            <div className="font-semibold text-text-primary">
              {request.deliveryDate}
            </div>
            <div className="text-text-muted">
              Tổng lượng xuất: <strong>{totalRequiredBoxes} hộp</strong> ({request.totalSqm} m²)
            </div>
          </div>
        </div>
      </Card>

      {/* Col 3: Tiến độ soạn hàng & Người thực hiện */}
      <Card className="rounded-xl border border-border-default bg-white p-5 shadow-xs flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-text-primary text-xs uppercase tracking-wider">
              Tiến độ gán lô & Soạn hàng
            </span>
            {isFullyAssigned ? (
              <span className="text-xs font-semibold text-color-success flex items-center gap-1">
                <CheckCircleOutlined /> Đã gán đủ
              </span>
            ) : (
              <span className="text-xs font-semibold text-color-warning">
                Đang xử lý
              </span>
            )}
          </div>

          {/* Progress bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-text-secondary">
                Đã gán: <strong className="text-text-primary">{assignedLinesCount}/{totalLines} dòng</strong>
              </span>
              <span className="font-bold text-brand-primary">{progressPercent}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  isFullyAssigned ? 'bg-color-success' : 'bg-brand-primary'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-text-muted mt-1">
              <span>Đã phân bổ: {totalAssignedBoxes} hộp</span>
              <span>Tổng cần: {totalRequiredBoxes} hộp</span>
            </div>
          </div>

          {/* Người soạn hàng */}
          <div className="pt-2 border-t border-border-default">
            <label className="block text-xs font-semibold text-text-muted mb-1">
              Thủ kho phụ trách soạn hàng
            </label>
            <Input
              value={pickerName}
              onChange={(e) => onPickerNameChange(e.target.value)}
              placeholder="Nhập tên thủ kho soạn hàng..."
              disabled={!isEditable}
              className="w-full"
            />
          </div>
        </div>

        {isEditable && (
          <div className="pt-3">
            <Button
              variant="outline"
              onClick={onAutoSuggestAll}
              className="w-full text-xs font-semibold text-brand-primary border-brand-primary"
            >
              <ThunderboltOutlined className="mr-1" />
              Tự động gợi ý gán lô tất cả
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
});

IssueRequestPickingGeneralCard.displayName = 'IssueRequestPickingGeneralCard';

