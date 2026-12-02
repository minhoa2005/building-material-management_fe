import { exactOrZero } from '@shared/lib/exactDecimal';
import React from 'react';
import {
  CalendarOutlined,
  FileTextOutlined,
  HomeOutlined,
  RightOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import { formatDecimalNumber } from '../../components/replenishmentUtils';

export interface ReplenishmentSmartCardsProps {
  totalLines: number;
  totalRequestedQtyBase: string;
  totalApprovedQtyBase: string;
  approvedLinesCount: number;
  purchaseOrdersCount: number;
  baseUomName?: string;
  onViewPurchaseOrders?: () => void;
  warehouseDisplay?: string;
  neededOnFormatted?: string;
  createdAtFormatted?: string;
  createdByName?: string;
  submittedByName?: string | null;
  triggerReason?: string | null;
  note?: string | null;
}

export const ReplenishmentSmartCards: React.FC<ReplenishmentSmartCardsProps> = ({
  totalLines,
  totalRequestedQtyBase,
  totalApprovedQtyBase,
  approvedLinesCount,
  purchaseOrdersCount,
  baseUomName = 'm²',
  onViewPurchaseOrders,
  warehouseDisplay,
  neededOnFormatted,
  createdAtFormatted,
  createdByName,
  submittedByName,
  triggerReason,
  note,
}) => {
  const requested = exactOrZero(totalRequestedQtyBase);
  const approved = exactOrZero(totalApprovedQtyBase);
  const approvalPercent =
    requested.gt(0)
      ? approved.div(requested).mul(100).toDecimalPlaces(0).toNumber()
      : 0;

  const hasMetadata = Boolean(warehouseDisplay || neededOnFormatted || createdByName);

  const kpiCells = (
    <div className="grid grid-cols-2 gap-px bg-border-divider h-full">
      <div className="bg-bg-card p-4 sm:p-5 flex flex-col justify-between gap-2">
        <span className="text-xs font-medium text-text-secondary">Số mặt hàng</span>
        <div className="flex items-baseline gap-2">
          <span className="text-xl font-bold text-brand tabular-nums">{totalLines}</span>
          <span className="text-xs text-text-secondary">mã sản phẩm</span>
        </div>
      </div>

      <div className="bg-bg-card p-4 sm:p-5 flex flex-col justify-between gap-2">
        <span className="text-xs font-medium text-text-secondary">Tổng lượng yêu cầu</span>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-xl font-bold text-text-main tabular-nums">
            {formatDecimalNumber(totalRequestedQtyBase)}
          </span>
          <span className="text-xs text-text-secondary">{baseUomName}</span>
        </div>
      </div>

      <div className="bg-bg-card p-4 sm:p-5 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Tổng lượng đã duyệt</span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-sm border tabular-nums ${
              approved.gt(0)
                ? 'bg-status-success-light text-status-success border-status-success-border'
                : 'bg-neutral-bg text-neutral-text border-neutral-border'
            }`}
          >
            {approvalPercent}%
          </span>
        </div>
        <div>
          <div className="flex items-baseline gap-2 flex-wrap">
            <span
              className={`text-xl font-bold tabular-nums ${
                approved.gt(0) ? 'text-status-success' : 'text-text-main'
              }`}
            >
              {formatDecimalNumber(totalApprovedQtyBase)}
            </span>
            <span className="text-xs text-text-secondary">{baseUomName}</span>
          </div>
          <div className="text-xs text-text-secondary mt-1 tabular-nums">
            {approved.gt(0)
              ? `${approvedLinesCount}/${totalLines} dòng được duyệt`
              : 'Chưa có dòng nào được duyệt'}
          </div>
        </div>
      </div>

      <div className="bg-bg-card p-4 sm:p-5 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">Đơn mua hàng (PO)</span>
          {onViewPurchaseOrders && (
            <button
              type="button"
              onClick={onViewPurchaseOrders}
              className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-0.5 bg-transparent border-0 p-0 cursor-pointer"
            >
              <span>Xem</span>
              <RightOutlined className="text-xs" />
            </button>
          )}
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-brand tabular-nums">
              {purchaseOrdersCount}
            </span>
            <span className="text-xs text-text-secondary">đơn liên kết</span>
          </div>
          <div className="text-xs text-text-secondary mt-1">
            {purchaseOrdersCount > 0 ? 'Đã lập đơn mua hàng' : 'Chưa lập đơn mua hàng'}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Card className="border-border-divider rounded-md overflow-hidden [&_.ant-card-body]:p-0">
      {hasMetadata ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-divider">
          <div className="lg:col-span-7 p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-medium text-text-secondary flex items-center gap-2">
                <HomeOutlined />
                <span>Kho tiếp nhận</span>
              </div>
              <div className="text-sm font-semibold text-text-main break-words">
                {warehouseDisplay}
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <div className="text-xs font-medium text-text-secondary flex items-center gap-2">
                <CalendarOutlined />
                <span>Thời hạn cần hàng</span>
              </div>
              <div className="text-sm font-semibold text-text-main tabular-nums">
                {neededOnFormatted}
              </div>
              {createdAtFormatted && (
                <div className="text-xs text-text-secondary tabular-nums">
                  Ngày tạo: {createdAtFormatted}
                </div>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="text-xs font-medium text-text-secondary flex items-center gap-2">
                <UserOutlined />
                <span>Người lập phiếu</span>
              </div>
              <div className="text-sm font-semibold text-text-main break-words">
                {createdByName || 'Hệ thống'}
              </div>
              {submittedByName && (
                <div className="text-xs text-text-secondary break-words">
                  Gửi duyệt: {submittedByName}
                </div>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="text-xs font-medium text-text-secondary flex items-center gap-2">
                <FileTextOutlined />
                <span>Căn cứ & ghi chú</span>
              </div>
              <div className="text-sm text-text-main break-words whitespace-pre-wrap leading-relaxed">
                {triggerReason ? <div className="font-medium">{triggerReason}</div> : null}
                {note ? (
                  <div className={triggerReason ? 'text-xs text-text-secondary mt-1' : 'font-medium'}>
                    Ghi chú: {note}
                  </div>
                ) : null}
                {!triggerReason && !note && (
                  <span className="text-text-secondary">Không có ghi chú</span>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0">{kpiCells}</div>
        </div>
      ) : (
        kpiCells
      )}
    </Card>
  );
};
