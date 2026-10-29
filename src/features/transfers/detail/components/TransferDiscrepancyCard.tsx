import React from 'react';
import {
  CameraOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  HistoryOutlined,
  PictureOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Tag } from '@shared/ui';
import type { StockTransfer } from '@features/transfers/types';

interface TransferDiscrepancyCardProps {
  transfer: StockTransfer;
  formatVND: (num: number) => string;
  onOpenApproveModal?: () => void;
  onOpenRejectModal?: () => void;
  onViewEvidencePhoto: (index: number) => void;
  canApprove?: boolean;
}

export const TransferDiscrepancyCard: React.FC<TransferDiscrepancyCardProps> = React.memo(({
  transfer,
  formatVND,
  onOpenApproveModal,
  onOpenRejectModal,
  onViewEvidencePhoto,
  canApprove = false,
}) => {
  const d = transfer.discrepancy;
  if (!d && transfer.status !== 'rejected') return null;

  const isPending = transfer.status === 'discrepancy_pending';
  const isRejected = transfer.status === 'rejected';
  const isCompleted = transfer.status === 'completed';

  const renderResolvedLabel = (resType?: string) => {
    switch (resType) {
      case 'transit_damage':
        return 'Ghi nhận vỡ do vận chuyển (chuyển sang Hư hỏng)';
      case 'source_loss':
        return 'Ghi nhận thất thoát kho nguồn (kho xuất chịu phạt)';
      case 'dest_excess':
        return 'Ghi nhận nhận thừa kho đích (nhập thêm vào tồn kho)';
      case 'tone_calibre_mismatch':
        return 'Sai Tone/Calibre (chuyển trả kho tổng)';
      case 'recount':
        return 'Yêu cầu đếm lại';
      default:
        return 'Đã hoàn tất xử lý';
    }
  };

  return (
    <Card className="border-status-error/30 bg-status-error/5 p-5 rounded-xl shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-status-error/20 pb-3">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-status-error/15 text-status-error">
            <WarningOutlined className="text-lg" />
          </span>
          <div>
            <h3 className="font-bold text-text-main text-sm sm:text-base flex items-center gap-2">
              Biên Bản & Khối Thẩm Định Chênh Lệch Chuyển Kho (UC-69)
              {isPending && (
                <Tag className="bg-status-error text-white font-bold text-[11px] border-0">
                  Chờ duyệt
                </Tag>
              )}
            </h3>
            <p className="text-text-muted text-xs">
              Thủ kho giao nhận phát hiện bất thường về số lượng/chất lượng khi mở bạt xe
            </p>
          </div>
        </div>

        {d && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted">Giá trị thiệt hại:</span>
            <span className="font-mono font-black text-status-error text-base sm:text-lg">
              {formatVND(d.diffValue)}
            </span>
          </div>
        )}
      </div>

      {/* Discrepancy details */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1">
          <span className="text-text-muted block text-[11px]">Sản phẩm & Lô phát sinh:</span>
          <div className="font-bold text-text-main line-clamp-1">{d?.productName || 'N/A'}</div>
          <div className="font-mono text-brand font-semibold text-[11px]">
            Lô: {d?.lotNumber || 'N/A'} ({d?.colorTone || 'Tone N/A'} • {d?.calibre || 'Cỡ N/A'})
          </div>
        </div>

        <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1">
          <span className="text-text-muted block text-[11px]">Số lượng đối soát:</span>
          <div className="flex items-center gap-2">
            <span>Xuất: <strong>{d?.exportQty || 0}</strong></span>
            <span>•</span>
            <span>Nhận: <strong>{d?.importQty || 0}</strong></span>
          </div>
          <div className="font-mono font-bold text-status-error text-sm">
            {(d?.diffQty || 0) < 0
              ? `Thiếu ${Math.abs(d?.diffQty || 0)} hộp`
              : `Thừa ${d?.diffQty || 0} hộp`}
          </div>
        </div>

        <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1">
          <span className="text-text-muted block text-[11px]">Nguyên nhân kho báo cáo:</span>
          <p className="text-text-main font-semibold leading-relaxed line-clamp-2">
            {d?.reason || 'Chưa ghi nhận nguyên nhân'}
          </p>
        </div>

        <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1">
          <span className="text-text-muted block text-[11px]">Đề xuất từ thủ kho nhận:</span>
          <p className="text-text-secondary leading-relaxed line-clamp-2">
            {d?.proposal || 'Chờ Store Owner phê duyệt'}
          </p>
        </div>
      </div>

      {/* 90-Day Route History & References */}
      <div className="p-3.5 bg-white rounded-lg border border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <HistoryOutlined className="text-brand text-base" />
          <div>
            <span className="font-bold text-text-main">
              Dữ liệu tham chiếu lịch sử tuyến xe 90 ngày gần nhất:
            </span>
            <div className="text-text-secondary text-[11px] mt-0.5">
              Tuyến: {transfer.fromWarehouse} ➔ {transfer.toWarehouse} (Lái xe: {transfer.driverName})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <div>
            <span className="text-text-muted mr-1.5">Số lần lệch:</span>
            <strong className={transfer.discrepancyHistoryCount90d > 1 ? 'text-status-error' : 'text-text-main'}>
              {transfer.discrepancyHistoryCount90d} lần
            </strong>
          </div>
          <div>
            <span className="text-text-muted mr-1.5">Lũy kế thiệt hại:</span>
            <strong className="font-mono text-status-error">
              {formatVND(transfer.cumulativeDiscrepancyValue)}
            </strong>
          </div>
        </div>
      </div>

      {/* Evidence Photos */}
      {transfer.evidencePhotos && transfer.evidencePhotos.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold text-text-main flex items-center gap-1.5">
            <CameraOutlined className="text-brand" />
            Hình ảnh bằng chứng hiện trường & Biên bản đồng kiểm ({transfer.evidencePhotos.length} ảnh):
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {transfer.evidencePhotos.map((photo, idx) => (
              <Button
                key={photo.id}
                variant="ghost"
                onClick={() => onViewEvidencePhoto(idx)}
                className="h-auto! p-2.5! block! group rounded-lg border border-border-divider bg-white hover:border-brand! hover:shadow-xs transition-all text-left whitespace-normal w-full"
              >
                <div className="h-20 rounded bg-bg-neutral flex flex-col items-center justify-center p-2 text-center group-hover:bg-brand-light/30 transition-colors">
                  <PictureOutlined className="text-2xl text-brand mb-1" />
                  <span className="text-[10px] text-text-muted font-mono">{photo.title}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-text-main line-clamp-1">{photo.title}</span>
                  <span className="text-[10px] px-1 py-0.5 bg-red-100 text-status-error rounded font-semibold shrink-0 ml-1">
                    {photo.tag}
                  </span>
                </div>
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Resolved or Rejection info */}
      {isCompleted && d?.resolvedType && (
        <div className="p-3 bg-brand-light/30 rounded-lg border border-border-brand text-xs space-y-1">
          <div className="flex items-center gap-2 font-bold text-brand">
            <CheckCircleOutlined />
            <span>Store Owner đã phê duyệt: {renderResolvedLabel(d.resolvedType)}</span>
          </div>
          {transfer.approvalNotes && (
            <p className="text-text-secondary text-[11px]">
              Chỉ đạo: {transfer.approvalNotes}
            </p>
          )}
          {transfer.createdAdjustmentCode && (
            <div className="text-[11px] text-text-muted">
              Mã chứng từ điều chỉnh sổ kho liên kết: <strong className="font-mono text-brand">{transfer.createdAdjustmentCode}</strong>
            </div>
          )}
        </div>
      )}

      {isRejected && (
        <div className="p-3 bg-red-50 rounded-lg border border-red-200 text-xs space-y-1">
          <div className="flex items-center gap-2 font-bold text-status-error">
            <CloseCircleOutlined />
            <span>Đã từ chối và yêu cầu đếm lại:</span>
          </div>
          <p className="text-text-main font-semibold text-[11px]">
            {transfer.rejectionReason || 'Không có lý do chi tiết'}
          </p>
        </div>
      )}

      {/* Actions row for Owner */}
      {canApprove && isPending && (
        <div className="pt-2 border-t border-status-error/20 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-text-secondary">
            Store Owner thẩm định hiện trường và chỉ đạo ghi nhận tổn thất tài chính:
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="danger-outline"
              size="md"
              leftIcon={<CloseCircleOutlined />}
              onClick={onOpenRejectModal}
            >
              Yêu cầu đếm lại
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<CheckCircleOutlined />}
              onClick={onOpenApproveModal}
              className="font-bold shadow-sm"
            >
              Phê duyệt xử lý (UC-69)
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
});

TransferDiscrepancyCard.displayName = 'TransferDiscrepancyCard';

