import React from 'react';
import { EmptyState, Tag } from '@shared/ui';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';
import {
  baseToUnitQty,
  decisionMeta,
  formatDateTime,
  formatDecimalNumber,
} from '../../components/replenishmentUtils';

export interface ReplenishmentHistoryTabProps {
  detailData: ReplenishmentDetail | null;
}

const outcomeLabelMap: Record<string, string> = {
  APPROVE: 'Duyệt',
  REJECT: 'Từ chối',
  REVISE: 'Sửa lại',
};

export const ReplenishmentHistoryTab: React.FC<ReplenishmentHistoryTabProps> = ({
  detailData,
}) => {
  const history = detailData?.approvalHistory || [];
  const isCancelled =
    detailData?.workflowStatus === 'CANCELLED' ||
    Boolean(detailData?.cancelReason || detailData?.cancelledAt);

  if (history.length === 0 && !isCancelled) {
    return (
      <div className="pt-2">
        <div className="p-6 bg-bg-app rounded-md border border-border-divider">
          <EmptyState description="Chưa có lịch sử duyệt cho đề nghị này." />
        </div>
      </div>
    );
  }

  return (
    <div className="pt-2 space-y-4">
      {isCancelled && (
        <div className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag color="default" className="font-semibold text-xs px-3 py-0.5 text-text-main!">
                Đã hủy phiếu
              </Tag>
            </div>
            {detailData?.cancelledAt && (
              <div className="text-xs text-text-secondary tabular-nums">
                Thời gian: {formatDateTime(detailData.cancelledAt)}
              </div>
            )}
          </div>

          <div className="text-text-secondary text-sm flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Người hủy:{' '}
              <strong className="text-text-main font-semibold">
                {detailData?.cancelledBy?.fullName || 'Chưa rõ'}
              </strong>
            </span>
          </div>

          {detailData?.cancelReason && (
            <div className="p-3 bg-bg-card rounded-md border border-border-divider text-text-main break-words whitespace-pre-wrap leading-relaxed">
              <span className="font-semibold text-text-secondary">Lý do hủy: </span>
              {detailData.cancelReason}
            </div>
          )}
        </div>
      )}

      {history.map((approval) => {
        const dec = decisionMeta[approval.decision] || {
          label: approval.decision,
          color: 'default',
        };
        return (
          <div
            key={approval.id}
            className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag color={dec.color} className="font-semibold text-xs px-3 py-0.5">
                  {dec.label}
                </Tag>
                {approval.isForCurrentVersion && (
                  <span className="text-xs font-medium text-brand bg-bg-brand-soft px-2 py-0.5 rounded-sm border border-border-brand-soft">
                    Quyết định hiện hành
                  </span>
                )}
              </div>
              <div className="text-xs text-text-secondary tabular-nums">
                Thời gian: {formatDateTime(approval.decidedAt)}
              </div>
            </div>

            <div className="text-text-secondary text-sm flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Người duyệt:{' '}
                <strong className="text-text-main font-semibold">
                  {approval.decidedBy?.fullName || 'Chưa rõ'}
                </strong>
              </span>
              {approval.requestedBy?.fullName && (
                <span>
                  Người gửi:{' '}
                  <strong className="text-text-main font-medium">
                    {approval.requestedBy.fullName}
                  </strong>
                </span>
              )}
            </div>

            {approval.reason && (
              <div className="p-3 bg-bg-card rounded-md border border-border-divider text-text-main break-words whitespace-pre-wrap leading-relaxed">
                <span className="font-semibold text-text-secondary">Ý kiến / lý do: </span>
                {approval.reason}
              </div>
            )}

            {approval.lines && approval.lines.length > 0 && (
              <div className="pt-2 border-t border-border-divider space-y-2">
                <div className="text-xs font-medium text-text-secondary">
                  Chi tiết lượng duyệt từng dòng:
                </div>
                <div className="space-y-2">
                  {approval.lines.map((l, index) => {
                    const matchingLine = detailData?.lines?.find((line) => line.id === l.lineId);
                    const lineDisplay = matchingLine
                      ? `#${matchingLine.lineNo}`
                      : l.lineId
                        ? l.lineId.slice(-4)
                        : `#${index + 1}`;
                    const skuSuffix = matchingLine?.product?.sku
                      ? ` (${matchingLine.product.sku})`
                      : '';
                    const uomSuffix = matchingLine?.baseUom?.name
                      ? ` ${matchingLine.baseUom.name}`
                      : '';
                    const outcomeLabel = outcomeLabelMap[l.outcome] || l.outcome;
                    const showUnitConversion = Boolean(
                      l.approvedQtyBase != null &&
                        matchingLine?.enteredUnit &&
                        matchingLine.enteredUnit !== matchingLine.baseUom?.code,
                    );
                    const approvedEntered = showUnitConversion && matchingLine
                      ? baseToUnitQty(
                          l.approvedQtyBase,
                          {
                            code: matchingLine.enteredUnit,
                            basePerUnit: matchingLine.conversionSnapshot || '1',
                            areaMm2: matchingLine.enteredUom?.areaMm2,
                            isBase: false,
                          },
                          matchingLine.product?.wholeBaseUnits,
                        )
                      : null;
                    const requestedBase = matchingLine ? Number(matchingLine.qtyBase || 0) : null;
                    const approvedBase = l.approvedQtyBase != null ? Number(l.approvedQtyBase) : null;
                    const isReduced =
                      requestedBase != null &&
                      approvedBase != null &&
                      Number.isFinite(requestedBase) &&
                      Number.isFinite(approvedBase) &&
                      approvedBase < requestedBase;
                    const lineReason = l.reason?.trim();
                    const showLineReason = Boolean(
                      lineReason &&
                        approval.decision === 'APPROVE' &&
                        (isReduced || lineReason !== approval.reason?.trim()),
                    );
                    return (
                      <div key={l.lineId || index} className="space-y-1">
                        <Tag
                          color={l.outcome === 'APPROVE' ? 'green' : 'red'}
                          className="text-xs font-semibold px-2 py-0.5 tabular-nums text-text-main!"
                        >
                          Dòng {lineDisplay}
                          {skuSuffix}:{' '}
                          {showUnitConversion && approvedEntered != null
                            ? `${formatDecimalNumber(approvedEntered)} ${matchingLine?.enteredUom?.name || matchingLine?.enteredUom?.code || ''} (${formatDecimalNumber(l.approvedQtyBase)}${uomSuffix})`
                            : `${formatDecimalNumber(l.approvedQtyBase)}${uomSuffix}`}{' '}
                          ({outcomeLabel})
                        </Tag>
                        {showLineReason && (
                          <div className="text-xs text-text-main bg-bg-card px-3 py-2 rounded-md border border-border-divider break-words whitespace-pre-wrap">
                            <span className="font-semibold text-text-secondary">
                              Lý do duyệt giảm:{' '}
                            </span>
                            {lineReason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
