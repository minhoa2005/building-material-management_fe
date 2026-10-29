import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EyeInvisibleOutlined,
  FileAddOutlined,
  LockOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import type { StocktakeAudit } from '@features/stocktakes/types';
import { STOCKTAKE_STATUS_META } from './types';
import type { StocktakeDetailMetrics } from './types';

interface StocktakeDetailHeaderProps {
  audit: StocktakeAudit;
  metrics: StocktakeDetailMetrics;
  isOwner: boolean;
  onOpenLockModal: () => void;
  onSaveProgress: () => void;
  onCompleteCount: () => void;
  onOpenAdjustModal: () => void;
}

export const StocktakeDetailHeader: React.FC<StocktakeDetailHeaderProps> = ({
  audit,
  metrics,
  onOpenLockModal,
  onSaveProgress,
  onCompleteCount,
  onOpenAdjustModal,
}) => {
  const navigate = useNavigate();
  const statusMeta = STOCKTAKE_STATUS_META[audit.status] || STOCKTAKE_STATUS_META.draft;

  const isDraft = audit.status === 'draft';
  const isCounting = audit.status === 'locked_book' || audit.status === 'in_progress';
  const isCounted = audit.status === 'counted';
  const hasDiscrepancy = metrics.discrepancyLines > 0;
  const canCreateAdjustment =
    (isCounted || audit.status === 'in_progress' || audit.status === 'completed') &&
    hasDiscrepancy &&
    !audit.adjustmentCreated;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      {/* Top row: back navigation and action buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/stocktakes')}
            leftIcon={<ArrowLeftOutlined />}
            className="text-xs"
          >
            Quay lại
          </Button>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-black text-lg text-[#11025e]">{audit.code}</span>
            <Tag color={statusMeta.color} className="font-semibold text-xs">
              {statusMeta.label}
            </Tag>
            {audit.blindCount && (
              <Tag color="purple" icon={<EyeInvisibleOutlined />} className="text-xs">
                Đếm mù 100%
              </Tag>
            )}
            {audit.adjustmentCode && (
              <Tag
                color="blue"
                className="cursor-pointer hover:underline text-xs"
                onClick={() => navigate('/adjustments')}
              >
                Phiếu ĐC: {audit.adjustmentCode}
              </Tag>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* UC-73: Chốt số dư sổ sách tại cut-off */}
          {isDraft && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<LockOutlined />}
              onClick={onOpenLockModal}
              className="bg-[#11025e] hover:bg-[#1f0b7a] font-bold text-xs"
            >
              Chốt số dư sổ sách tại cut-off
            </Button>
          )}

          {/* Lưu tiến độ */}
          {isCounting && (
            <Button
              variant="outline"
              size="md"
              leftIcon={<SaveOutlined />}
              onClick={onSaveProgress}
              className="font-semibold text-xs"
            >
              Lưu tiến độ
            </Button>
          )}

          {/* Hoàn tất đếm */}
          {isCounting && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<CheckCircleOutlined />}
              onClick={onCompleteCount}
              className="bg-[#11025e] hover:bg-[#1f0b7a] font-bold text-xs"
            >
              Hoàn tất đếm ({metrics.countedLines}/{metrics.totalLines})
            </Button>
          )}

          {/* Tạo yêu cầu điều chỉnh */}
          {canCreateAdjustment && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<FileAddOutlined />}
              onClick={onOpenAdjustModal}
              className="bg-amber-600 hover:bg-amber-700 font-bold text-xs"
            >
              Tạo yêu cầu điều chỉnh từ chênh lệch ({metrics.discrepancyLines} dòng)
            </Button>
          )}
        </div>
      </div>

      {/* Main Title and Scope info */}
      <div>
        <h1 className="text-xl font-black text-slate-800 tracking-tight">{audit.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>
            Kho: <strong className="text-slate-700">{audit.warehouseName}</strong>
          </span>
          <span>&bull;</span>
          <span>
            Phạm vi: <strong className="text-slate-700">{audit.scope}</strong>
          </span>
          <span>&bull;</span>
          <span>
            Thời điểm cut-off:{' '}
            <strong className="text-slate-700">
              <ClockCircleOutlined className="mr-0.5 text-indigo-500" />
              {audit.cutOffTime}
            </strong>
          </span>
          <span>&bull;</span>
          <span>
            Bắt đầu đếm: <strong className="text-slate-700">{audit.countStartDate}</strong>
          </span>
          <span>&bull;</span>
          <span>
            Phụ trách: <strong className="text-slate-700">{audit.managerName}</strong>
          </span>
        </div>
      </div>

      {/* Progress & KPI Metrics strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-slate-500 font-medium">Tiến độ kiểm đếm:</div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-base font-black text-[#11025e]">
              {metrics.countedLines} / {metrics.totalLines} dòng
            </span>
            <span className="font-bold text-slate-600">({metrics.progressPercent}%)</span>
          </div>
          <div className="w-full bg-slate-200 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div
              className="bg-[#11025e] h-full rounded-full transition-all"
              style={{ width: `${metrics.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-slate-500 font-medium">Số dòng phát hiện lệch:</div>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`text-base font-black ${
                metrics.discrepancyLines > 0 ? 'text-amber-600' : 'text-slate-700'
              }`}
            >
              {metrics.discrepancyLines} dòng
            </span>
            <span className="text-[11px] text-slate-500">
              (Khớp {metrics.matchedLines} dòng)
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Tổng lệch: {metrics.totalDiffBoxes > 0 ? `+${metrics.totalDiffBoxes}` : metrics.totalDiffBoxes} hộp
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-slate-500 font-medium">Tỉ lệ chính xác sổ sách:</div>
          <div className="text-base font-black text-emerald-700 mt-1">
            {metrics.accuracyRatePercent}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {metrics.discrepancyLines === 0
              ? 'Số dư sổ sách khớp 100%'
              : 'Phát sinh hao hụt hoặc dôi thừa'}
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-slate-500 font-medium">Chênh lệch giá trị ròng:</div>
          <div
            className={`text-base font-black mt-1 ${
              metrics.totalDiffValue < 0
                ? 'text-red-600'
                : metrics.totalDiffValue > 0
                  ? 'text-blue-600'
                  : 'text-slate-700'
            }`}
          >
            {metrics.totalDiffValue < 0
              ? `-${Math.abs(metrics.totalDiffValue).toLocaleString('vi-VN')} đ`
              : metrics.totalDiffValue > 0
                ? `+${metrics.totalDiffValue.toLocaleString('vi-VN')} đ`
                : '0 đ'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {metrics.totalDiffSqm > 0 ? `+${metrics.totalDiffSqm}` : metrics.totalDiffSqm} m² diện tích
          </div>
        </div>
      </div>
    </div>
  );
};

