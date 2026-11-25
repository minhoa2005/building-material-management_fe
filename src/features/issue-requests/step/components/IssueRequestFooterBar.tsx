import React from 'react';
import {
  CloseOutlined,
  ExportOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, Card } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import { ISSUE_REQUEST_CURRENCY } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestFooterBarProps {
  totalLines: number;
  totalBoxes: number;
  totalSqm: number;
  totalWeightKg: number;
  totalAmount: number;
  isDirty: boolean;
  onCancel: () => void;
  onSaveDraft: () => void;
  onSubmit: () => void;
}

export const IssueRequestFooterBar: React.FC<IssueRequestFooterBarProps> = React.memo(
  ({
    totalLines,
    totalBoxes,
    totalSqm,
    totalWeightKg,
    totalAmount,
    onCancel,
    onSaveDraft,
    onSubmit,
  }) => {
    const formatVND = (num: number) => formatCurrency(num, ISSUE_REQUEST_CURRENCY);

    return (
      <Card className="border-border-divider bg-bg-main shadow-xs sticky bottom-4 z-10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Summary KPIs */}
          <div className="flex flex-wrap items-center gap-6 divide-x divide-border-divider/60">
            <div>
              <span className="text-(length:--font-size-sm) font-semibold text-text-muted block">Số dòng hàng</span>
              <strong className="text-base font-bold text-text-main">{totalLines} dòng</strong>
            </div>

            <div className="pl-6">
              <span className="text-(length:--font-size-sm) font-semibold text-text-muted block">Tổng số hộp</span>
              <strong className="text-base font-bold text-text-main">
                {totalBoxes.toLocaleString()} <span className="text-xs font-normal text-text-muted">hộp</span>
              </strong>
            </div>

            <div className="pl-6">
              <span className="text-(length:--font-size-sm) font-semibold text-text-muted block">Tổng diện tích thực</span>
              <strong className="text-base font-bold text-brand">
                {totalSqm.toLocaleString()} <span className="text-xs font-normal text-text-muted">m²</span>
              </strong>
            </div>

            <div className="pl-6">
              <span className="text-(length:--font-size-sm) font-semibold text-text-muted block">Tổng tải trọng</span>
              <strong className="text-base font-bold text-text-main">
                {totalWeightKg.toLocaleString()} <span className="text-xs font-normal text-text-muted">kg (≈ {(totalWeightKg / 1000).toFixed(2)} tấn)</span>
              </strong>
            </div>

            <div className="pl-6">
              <span className="text-(length:--font-size-sm) font-semibold text-text-muted block">Tổng giá trị dự kiến</span>
              <strong className="text-lg font-bold text-brand font-mono">
                {formatVND(totalAmount)}
              </strong>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 justify-end shrink-0">
            <Button
              variant="outline"
              onClick={onCancel}
              leftIcon={<CloseOutlined />}
            >
              Huỷ
            </Button>
            <Button
              variant="outline"
              onClick={onSaveDraft}
              leftIcon={<SaveOutlined />}
            >
              Lưu nháp
            </Button>
            <Button
              variant="primary"
              onClick={onSubmit}
              leftIcon={<ExportOutlined />}
              disabled={totalLines === 0}
            >
              Gửi yêu cầu xuất kho
            </Button>
          </div>
        </div>
      </Card>
    );
  },
);

IssueRequestFooterBar.displayName = 'IssueRequestFooterBar';
