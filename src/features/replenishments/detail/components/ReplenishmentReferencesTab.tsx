import React from 'react';
import {
  ApartmentOutlined,
  LockOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons';
import { EmptyState, Tag } from '@shared/ui';
import type { ReplenishmentDetail } from '@shared/types/replenishments/replenishment.types';
import { formatDecimalNumber } from '../../components/replenishmentUtils';

export interface ReplenishmentReferencesTabProps {
  detailData: ReplenishmentDetail | null;
  onNavigatePurchaseOrder: (poId: string) => void;
}

const poStatusMap: Record<string, string> = {
  DRAFT: 'Bản nháp',
  OPEN: 'Chờ nhận',
  PARTIAL: 'Nhận một phần',
  COMPLETED: 'Hoàn thành',
  CLOSED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

const reservationStatusMap: Record<string, string> = {
  ACTIVE: 'Đang giữ',
  RELEASED: 'Đã nhả',
  FULFILLED: 'Đã cấp',
  CANCELLED: 'Đã hủy',
};

export const ReplenishmentReferencesTab: React.FC<ReplenishmentReferencesTabProps> = ({
  detailData,
  onNavigatePurchaseOrder,
}) => {
  if (!detailData) return null;

  const purchaseReferences = detailData.purchaseReferences || [];
  const reservations = detailData.reservations || [];
  const allocations = detailData.allocations || [];

  const lineSummaryFor = (lineId?: string) => {
    if (!lineId) return null;
    const matched = detailData.lines.find((line) => line.id === lineId);
    if (!matched) return null;
    return `Dòng #${matched.lineNo}${matched.product?.sku ? `, ${matched.product.sku}` : ''}`;
  };

  return (
    <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
      {/* Purchase orders */}
      <div className="space-y-3">
        <div className="font-semibold text-text-main text-base flex items-center gap-2">
          <ShoppingCartOutlined className="text-brand" />
          <span>Đơn mua hàng liên kết</span>
        </div>
        {purchaseReferences.length > 0 ? (
          <div className="space-y-2">
            {purchaseReferences.map((po) => (
              <div
                key={po.id}
                className="p-3 rounded-md border border-border-divider bg-bg-app flex items-center justify-between gap-2 hover:border-border-brand transition-colors"
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className="font-mono font-semibold text-brand text-xs px-2 py-0.5 bg-bg-brand-soft rounded-sm border border-border-brand-soft /* taste-skill-ignore */">
                    Đơn mua
                  </span>
                  {po.access === 'READABLE' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigatePurchaseOrder(po.id)}
                        className="font-semibold text-brand hover:underline cursor-pointer text-sm bg-transparent border-0 p-0"
                      >
                        {po.documentNo || po.id}
                      </button>
                      {po.workflowStatus && (
                        <Tag color="blue" className="text-xs font-medium">
                          {poStatusMap[po.workflowStatus] || po.workflowStatus}
                        </Tag>
                      )}
                    </>
                  ) : (
                    <span className="text-text-secondary flex items-center gap-1 text-xs">
                      <LockOutlined className="text-status-warning" />
                      <span>{po.id} (Không có quyền xem chi tiết)</span>
                    </span>
                  )}
                </div>
                <Tag color={po.access === 'READABLE' ? 'success' : 'default'} className="text-xs shrink-0">
                  {po.access === 'READABLE' ? 'Được xem' : 'Bị giới hạn'}
                </Tag>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 bg-bg-app rounded-md border border-border-divider">
            <EmptyState description="Chưa có đơn mua hàng liên kết." />
          </div>
        )}
      </div>

      {/* Reservations & allocations */}
      <div className="space-y-3">
        <div className="font-semibold text-text-main text-base flex items-center gap-2">
          <ApartmentOutlined className="text-brand" />
          <span>Giữ chỗ & phân bổ nguồn cung</span>
        </div>
        {reservations.length > 0 || allocations.length > 0 ? (
          <div className="space-y-2">
            {reservations.map((res) => {
              const lineContext = lineSummaryFor(res.demandLineId);
              return (
                <div
                  key={res.id}
                  className="p-3 rounded-md border border-border-divider bg-bg-app flex justify-between items-center gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div>
                      Giữ chỗ nhu cầu:{' '}
                      <strong className="text-text-main font-semibold tabular-nums">
                        {formatDecimalNumber(res.qtyBase)}
                      </strong>
                    </div>
                    {lineContext && (
                      <div className="text-xs text-text-secondary">{lineContext}</div>
                    )}
                  </div>
                  <Tag color="cyan" className="text-xs font-semibold shrink-0">
                    {reservationStatusMap[res.status] || res.status}
                  </Tag>
                </div>
              );
            })}
            {allocations.map((alloc) => {
              const lineContext = lineSummaryFor(alloc.demandLineId);
              return (
                <div
                  key={alloc.id}
                  className="p-3 rounded-md border border-border-divider bg-bg-app flex justify-between items-center gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div>
                      Phân bổ cung:{' '}
                      <strong className="text-text-main font-semibold tabular-nums">
                        {formatDecimalNumber(alloc.qtyBase)}
                      </strong>
                    </div>
                    {lineContext && (
                      <div className="text-xs text-text-secondary">{lineContext}</div>
                    )}
                  </div>
                  <Tag
                    color={alloc.supply.access === 'READABLE' ? 'green' : 'default'}
                    className="text-xs font-semibold shrink-0"
                  >
                    {alloc.supply.access === 'READABLE' ? 'Đã gán nguồn' : 'Nguồn bị giới hạn'}
                  </Tag>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 bg-bg-app rounded-md border border-border-divider">
            <EmptyState description="Chưa có bản ghi phân bổ hoặc giữ chỗ." />
          </div>
        )}
      </div>
    </div>
  );
};
