import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  EyeOutlined,
  FileTextOutlined,
  RollbackOutlined,
  ShopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Button, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { SupplierReturnOrder, DefectType } from '@features/supplier-returns/types';

interface UseSupplierReturnsColumnsOptions {
  canApprove: boolean;
  onOpenDrawer: (order: SupplierReturnOrder) => void;
  onOpenQuickApprove: (order: SupplierReturnOrder) => void;
  onViewEvidence: (order: SupplierReturnOrder, defaultIdx?: number) => void;
  renderDefectTag: (defectType?: DefectType, severity?: 'critical' | 'major' | 'minor') => React.ReactNode;
  formatVND: (num: number) => string;
}

export const useSupplierReturnsColumns = ({
  canApprove,
  onOpenDrawer,
  onOpenQuickApprove,
  onViewEvidence,
  renderDefectTag,
  formatVND,
}: UseSupplierReturnsColumnsOptions): ColumnsType<SupplierReturnOrder> => {
  return useMemo(
    () => [
      {
        title: 'Mã Phiếu & Ngày Lập',
        key: 'code',
        width: 170,
        render: (_, r) => (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <Link
                to={`/supplier-returns/${r.id}`}
                className="font-mono font-bold text-brand hover:underline"
              >
                {r.code}
              </Link>
            </div>
            <div className="text-[11px] text-text-muted flex items-center gap-1">
              <ClockCircleOutlined className="text-[10px]" />
              {r.createdAt}
            </div>
            {r.warehouseName && (
              <div className="text-[10px] text-text-secondary inline-block px-1.5 py-0.2 bg-bg-neutral rounded border border-border-divider">
                {r.warehouseName}
              </div>
            )}
          </div>
        ),
      },
      {
        title: 'Nhà Cung Cấp & Tỉ Lệ Lỗi KCS',
        key: 'supplier',
        width: 250,
        render: (_, r) => {
          const isHighDefect = r.supplierDefectRate90d > 2.0;
          return (
            <div className="space-y-1.5">
              <div className="font-semibold text-text-main flex items-center gap-1.5">
                <ShopOutlined className="text-text-muted text-xs" />
                <span>{r.supplierName}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${
                    isHighDefect
                      ? 'bg-status-error/15 text-status-error border border-status-error/30'
                      : 'bg-brand-light text-brand border border-border-brand/30'
                  }`}
                >
                  {isHighDefect && <AlertOutlined className="text-[11px]" />}
                  Lỗi 90d: <strong>{r.supplierDefectRate90d}%</strong>
                </span>

                {isHighDefect && (
                  <Tooltip title="Tỉ lệ lỗi vượt trần 2.0% theo hợp đồng nguyên tắc đại lý, kích hoạt quyền phạt 5% giá trị lô gạch!">
                    <span className="text-[10px] font-bold text-status-error bg-status-error/10 border border-status-error/30 px-1 rounded">
                      Phạt 5%
                    </span>
                  </Tooltip>
                )}
              </div>
              <div className="text-[10px] text-text-muted">
                Đã trả trước đó: <strong>{r.previousReturnsCount} lần</strong> &bull; BB:{' '}
                <span className="font-mono text-brand font-medium">
                  {r.kcsReportCode || 'BBKĐ-01'}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        title: 'Mặt Hàng & Chi Tiết Lô Gạch Trả',
        key: 'items',
        render: (_, r) => {
          const firstItem = r.items[0];
          const extraItemsCount = r.items.length - 1;
          return (
            <div className="space-y-1.5 py-1">
              {firstItem && (
                <div className="space-y-1">
                  <div className="font-semibold text-text-main text-xs line-clamp-1">
                    {firstItem.productName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                    <span>
                      Lô: <strong className="font-mono text-brand">{firstItem.lotNumber}</strong>
                    </span>
                    {firstItem.colorTone && (
                      <span>
                        Tone: <strong className="text-text-secondary">{firstItem.colorTone}</strong>
                      </span>
                    )}
                    {firstItem.calibre && (
                      <span>
                        Cỡ: <strong className="font-mono">{firstItem.calibre}</strong>
                      </span>
                    )}
                    {firstItem.palletNo && (
                      <span className="bg-bg-neutral px-1.5 py-0.2 rounded font-mono text-[10px]">
                        {firstItem.palletNo}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-text-main">
                      {firstItem.boxesCount || firstItem.requestedQty} hộp
                    </span>
                    {firstItem.totalSqm && (
                      <span className="text-text-muted text-[11px]">
                        ({firstItem.totalSqm.toFixed(1)} m²)
                      </span>
                    )}
                    {renderDefectTag(firstItem.defectType, firstItem.defectSeverity)}
                  </div>

                  <div className="text-[11px] text-text-muted italic line-clamp-1">
                    &quot;{firstItem.reason}&quot;
                  </div>
                </div>
              )}

              {extraItemsCount > 0 && (
                <span className="text-[11px] text-brand font-medium">
                  +{extraItemsCount} mặt hàng gạch khác trong phiếu
                </span>
              )}

              <div className="pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<CameraOutlined />}
                  onClick={() => onViewEvidence(r)}
                  className="h-6! px-1.5! text-[11px] text-brand hover:bg-brand-light border-0! font-medium"
                >
                  Xem {r.evidencePhotos?.length || 3} ảnh chứng cứ KCS
                </Button>
              </div>
            </div>
          );
        },
      },
      {
        title: 'Giá Trị Trả & Bồi Hoàn',
        key: 'values',
        width: 190,
        render: (_, r) => (
          <div className="space-y-1">
            <div className="text-sm font-black text-status-error font-mono">
              {formatVND(r.returnTotalValue)}
            </div>
            {r.penaltyApplied && r.penaltyAmount ? (
              <div className="text-[10px] text-status-error font-semibold bg-status-error/10 px-1.5 py-0.5 rounded border border-status-error/30">
                Phạt 5%: +{formatVND(r.penaltyAmount)}
              </div>
            ) : null}
            <div className="text-[11px] text-text-muted">
              Công nợ NCC:{' '}
              <span className="font-mono text-text-secondary">
                {formatVND(r.supplierTotalDebt || 1250000000)}
              </span>
            </div>
          </div>
        ),
      },
      {
        title: 'Hình Thức Bồi Thường',
        key: 'compensation',
        width: 160,
        render: (_, r) => {
          const type = r.compensationType || 'debt_deduction';
          if (type === 'debt_deduction') {
            return (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                  <DollarOutlined className="text-[10px]" /> Cấn trừ công nợ
                </span>
                <div className="text-[10px] text-text-muted">Giảm trừ kỳ đối soát</div>
              </div>
            );
          }
          if (type === 'exchange') {
            return (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                  <SyncOutlined className="text-[10px]" /> Đổi lô mới
                </span>
                <div className="text-[10px] text-text-muted">Đúng Tone &amp; Calibre</div>
              </div>
            );
          }
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <RollbackOutlined className="text-[10px]" /> Hoàn tiền mặt
              </span>
              <div className="text-[10px] text-text-muted">Chuyển khoản NCC</div>
            </div>
          );
        },
      },
      {
        title: 'Trạng Thái',
        dataIndex: 'status',
        key: 'status',
        width: 130,
        render: (st: string) => {
          if (st === 'draft') {
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
                <FileTextOutlined className="text-[10px]" /> Nháp
              </span>
            );
          }
          if (st === 'pending') {
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <ClockCircleOutlined className="text-[10px]" /> Chờ duyệt
              </span>
            );
          }
          if (st === 'approved') {
            return (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <CheckCircleOutlined className="text-[10px]" /> Đã duyệt
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined className="text-[10px]" /> Từ chối
            </span>
          );
        },
      },
      {
        title: 'Thao Tác',
        key: 'actions',
        width: 170,
        fixed: 'right',
        render: (_, record) => {
          const isPending = record.status === 'pending';
          return (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenDrawer(record)}
                leftIcon={<EyeOutlined />}
                className="text-xs"
              >
                {canApprove && isPending ? 'Thẩm định' : 'Chi tiết'}
              </Button>
              {canApprove && isPending && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenQuickApprove(record)}
                  className="text-xs"
                >
                  Duyệt
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [canApprove, formatVND, onOpenDrawer, onOpenQuickApprove, onViewEvidence, renderDefectTag],
  );
};

