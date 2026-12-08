import { parseExactDecimal } from '@shared/lib/exactDecimal';
import { useUnitName } from '@shared/lib/useUnitName';
import React, { useMemo } from 'react';
import { EmptyState, Tag } from '@shared/ui';
import type {
  ReplenishmentApprovalDTO,
  ReplenishmentApprovalEditDTO,
  ReplenishmentDetail,
} from '@shared/types/replenishments/replenishment.types';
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

type TimelineEntry =
  | {
      key: string;
      kind: 'CANCELLED';
      timestamp: number | null;
      priority: number;
      occurredAt: string | null;
    }
  | {
      key: string;
      kind: 'CLOSED';
      timestamp: number | null;
      priority: number;
      occurredAt: string | null;
    }
  | {
      key: string;
      kind: 'APPROVAL_EDIT';
      timestamp: number | null;
      priority: number;
      edit: ReplenishmentApprovalEditDTO;
    }
  | {
      key: string;
      kind: 'APPROVAL';
      timestamp: number | null;
      priority: number;
      approval: ReplenishmentApprovalDTO;
    };

function toSortTimestamp(value?: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

export const ReplenishmentHistoryTab: React.FC<ReplenishmentHistoryTabProps> = ({
  detailData,
}) => {
  const unitName = useUnitName();

  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const entries: TimelineEntry[] = [];
    const isCancelled =
      detailData?.workflowStatus === 'CANCELLED' ||
      Boolean(detailData?.cancelReason || detailData?.cancelledAt);
    const isClosed =
      detailData?.workflowStatus === 'CLOSED' ||
      Boolean(detailData?.closureReason || detailData?.closedAt);

    if (isCancelled) {
      entries.push({
        key: 'cancelled',
        kind: 'CANCELLED',
        timestamp: toSortTimestamp(detailData?.cancelledAt),
        priority: 4,
        occurredAt: detailData?.cancelledAt ?? null,
      });
    }

    if (isClosed) {
      entries.push({
        key: 'closed',
        kind: 'CLOSED',
        timestamp: toSortTimestamp(detailData?.closedAt),
        priority: 3,
        occurredAt: detailData?.closedAt ?? null,
      });
    }

    for (const edit of detailData?.approvalEdits ?? []) {
      entries.push({
        key: `edit-${edit.id}`,
        kind: 'APPROVAL_EDIT',
        timestamp: toSortTimestamp(edit.editedAt),
        priority: 1,
        edit,
      });
    }

    for (const approval of detailData?.approvalHistory ?? []) {
      entries.push({
        key: `approval-${approval.id}`,
        kind: 'APPROVAL',
        timestamp: toSortTimestamp(approval.decidedAt),
        priority: approval.isForCurrentVersion ? 2 : 0,
        approval,
      });
    }

    return entries.sort((a, b) => {
      if (a.timestamp === null && b.timestamp === null) return b.priority - a.priority;
      if (a.timestamp === null) return 1;
      if (b.timestamp === null) return -1;
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.priority - a.priority;
    });
  }, [detailData]);

  if (timelineEntries.length === 0) {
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
      {timelineEntries.map((entry) => {
        if (entry.kind === 'CANCELLED') {
          return (
            <div
              key={entry.key}
              className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-(length:--font-size-md)"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag color="default" className="font-semibold text-(length:--font-size-sm) px-3 py-0.5 text-text-main!">
                    Đã hủy phiếu
                  </Tag>
                </div>
                {entry.occurredAt && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    Thời gian: {formatDateTime(entry.occurredAt)}
                  </div>
                )}
              </div>

              <div className="text-text-secondary text-(length:--font-size-md) flex flex-wrap gap-x-4 gap-y-1">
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
          );
        }

        if (entry.kind === 'CLOSED') {
          return (
            <div
              key={entry.key}
              className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-(length:--font-size-md)"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag color="default" className="font-semibold text-(length:--font-size-sm) px-3 py-0.5 text-text-main!">
                    Đã đóng
                  </Tag>
                </div>
                {entry.occurredAt && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    Thời gian: {formatDateTime(entry.occurredAt)}
                  </div>
                )}
              </div>

              <div className="text-text-secondary text-(length:--font-size-md) flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Người đóng:{' '}
                  <strong className="text-text-main font-semibold">
                    {detailData?.closedBy?.fullName || 'Chưa rõ'}
                  </strong>
                </span>
              </div>

              {detailData?.closureReason && (
                <div className="p-3 bg-bg-card rounded-md border border-border-divider text-text-main break-words whitespace-pre-wrap leading-relaxed">
                  <span className="font-semibold text-text-secondary">Lý do đóng: </span>
                  {detailData.closureReason}
                </div>
              )}
            </div>
          );
        }

        if (entry.kind === 'APPROVAL_EDIT') {
          const { edit } = entry;
          return (
            <div
              key={entry.key}
              className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-(length:--font-size-md)"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag color="orange" className="font-semibold text-(length:--font-size-sm) px-3 py-0.5">
                    Sửa sau duyệt
                  </Tag>
                </div>
                {edit.editedAt && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    Thời gian: {formatDateTime(edit.editedAt)}
                  </div>
                )}
              </div>

              <div className="text-text-secondary text-(length:--font-size-md) flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Người sửa:{' '}
                  <strong className="text-text-main font-semibold">
                    {edit.editedBy?.fullName || 'Chưa rõ'}
                  </strong>
                </span>
              </div>

              <div className="p-3 bg-bg-card rounded-md border border-border-divider text-text-main break-words leading-relaxed">
                Lần duyệt trước hết hiệu lực; đề nghị chờ duyệt lại
              </div>
            </div>
          );
        }

        const { approval } = entry;
        const dec = decisionMeta[approval.decision] || {
          label: approval.decision,
          color: 'default',
        };
        return (
          <div
            key={entry.key}
            className="p-4 rounded-md border border-border-divider bg-bg-app space-y-3 text-(length:--font-size-md)"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Tag color={dec.color} className="font-semibold text-(length:--font-size-sm) px-3 py-0.5">
                  {dec.label}
                </Tag>
                {approval.isForCurrentVersion && (
                  <span className="text-(length:--font-size-sm) font-medium text-brand bg-bg-brand-soft px-2 py-0.5 rounded-sm border border-border-brand-soft">
                    Quyết định hiện hành
                  </span>
                )}
                {approval.decision === 'APPROVE' && !approval.isForCurrentVersion && (
                  <Tag color="default" className="font-medium text-(length:--font-size-sm) px-2 py-0.5 text-text-secondary!">
                    Hết hiệu lực
                  </Tag>
                )}
              </div>
              {approval.decidedAt && (
                <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                  Thời gian: {formatDateTime(approval.decidedAt)}
                </div>
              )}
            </div>

            <div className="text-text-secondary text-(length:--font-size-md) flex flex-wrap gap-x-4 gap-y-1">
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
                <div className="text-(length:--font-size-sm) font-medium text-text-secondary">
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
                    const baseUnitCode = matchingLine?.baseUom?.code;
                    const uomSuffix = baseUnitCode
                      ? ` ${unitName(baseUnitCode)}`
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
                    const requested = parseExactDecimal(matchingLine?.qtyBase);
                    const approved = parseExactDecimal(l.approvedQtyBase);
                    const isReduced = requested && approved?.lt(requested);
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
                          className="text-(length:--font-size-sm) font-semibold px-2 py-0.5 tabular-nums text-text-main!"
                        >
                          Dòng {lineDisplay}
                          {skuSuffix}:{' '}
                          {showUnitConversion && approvedEntered != null
                            ? `${formatDecimalNumber(approvedEntered)} ${unitName(matchingLine?.enteredUnit || matchingLine?.enteredUom?.code)} (${formatDecimalNumber(l.approvedQtyBase)}${uomSuffix})`
                            : `${formatDecimalNumber(l.approvedQtyBase)}${uomSuffix}`}{' '}
                          ({outcomeLabel})
                        </Tag>
                        {showLineReason && (
                          <div className="text-(length:--font-size-sm) text-text-main bg-bg-card px-3 py-2 rounded-md border border-border-divider break-words whitespace-pre-wrap">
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
