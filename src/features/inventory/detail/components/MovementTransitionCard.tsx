import {
  ArrowRightOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';

import { Card, SectionCard } from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';
import { renderStockStatusTag } from './movementBadges';

interface MovementTransitionCardProps {
  movement: StockMovement;
}

export const MovementTransitionCard: FC<MovementTransitionCardProps> = ({ movement }) => {
  return (
    <SectionCard
      title={
        <div>
          <div className="text-base font-semibold text-slate-800">
            Dòng Chuyển Dịch & Trạng Thái Tồn Kho
          </div>
          <div className="text-xs font-normal text-slate-500">
            Chi tiết chuyển đổi trạng thái vật phẩm, vị trí lưu trữ và nhân sự vận hành
          </div>
        </div>
      }
      className="rounded-xl border border-slate-200/80 bg-white shadow-xs"
    >
      <div className="space-y-6">
        {/* Status Transition & Location Transition in 2 columns */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Column 1: Chuyển dịch trạng thái */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/50 p-4">
            <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-700">
              Trạng thái tồn kho
            </h4>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Trước biến động:</span>
                <div>{renderStockStatusTag(movement.statusBefore)}</div>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/80 text-slate-600">
                <ArrowRightOutlined />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Sau biến động:</span>
                <div>{renderStockStatusTag(movement.statusAfter)}</div>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              {movement.statusBefore === movement.statusAfter
                ? 'Trạng thái vật phẩm được giữ nguyên trong suốt quá trình dịch chuyển.'
                : 'Vật phẩm đã được cập nhật phân loại trạng thái tồn kho sau giao dịch.'}
            </p>
          </div>

          {/* Column 2: Luồng vị trí lưu kho */}
          <div className="rounded-xl border border-slate-200/70 bg-slate-50/50 p-4">
            <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-700">
              Vị trí lưu trữ & Kho bãi
            </h4>
            <div className="mb-2 text-xs text-slate-500">
              Kho tiếp nhận/xuất: <span className="font-semibold text-slate-800">{movement.warehouseName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <EnvironmentOutlined className="text-slate-400" />
                  <span>Vị trí xuất phát:</span>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {movement.fromLocationCode || '—'}
                </div>
                {movement.fromLocationName && (
                  <div className="text-xs text-slate-500 truncate" title={movement.fromLocationName}>
                    {movement.fromLocationName}
                  </div>
                )}
              </div>

              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-slate-600">
                <ArrowRightOutlined />
              </div>

              <div className="flex-1 rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <EnvironmentOutlined className="text-slate-400" />
                  <span>Vị trí đích đến:</span>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {movement.toLocationCode || '—'}
                </div>
                {movement.toLocationName && (
                  <div className="text-xs text-slate-500 truncate" title={movement.toLocationName}>
                    {movement.toLocationName}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Operational Actor & Notes */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Nhân sự thực hiện */}
          <Card className="rounded-xl border border-slate-200/70 bg-white p-0">
            <div className="p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <UserOutlined className="text-brand-primary" />
                <span>Nhân sự thực hiện giao dịch</span>
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Họ và tên:</span>
                  <span className="font-semibold text-slate-900">{movement.actor}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Chức vụ / Vai trò:</span>
                  <span className="font-medium text-slate-700">{movement.actorRole}</span>
                </div>
                {movement.department && (
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">Phòng ban:</span>
                    <span className="font-medium text-slate-700">{movement.department}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-500">Thời gian ghi nhận:</span>
                  <span className="flex items-center gap-1 font-medium text-slate-700">
                    <CalendarOutlined className="text-slate-400" />
                    {movement.timestamp}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Ghi chú nghiệp vụ */}
          <Card className="rounded-xl border border-slate-200/70 bg-white p-0">
            <div className="p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <InfoCircleOutlined className="text-brand-primary" />
                <span>Ghi chú & Diễn giải nghiệp vụ</span>
              </div>
              <div className="mt-3 rounded-lg border border-slate-200/60 bg-slate-50/60 p-3 text-sm text-slate-700">
                {movement.notes || 'Không có ghi chú thêm cho giao dịch biến động này.'}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </SectionCard>
  );
};

