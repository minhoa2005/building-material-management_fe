import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import type {
  DefectResolution,
  DefectSeverity,
  DefectSourceType,
  DefectType,
  DefectiveGoodStatus,
} from '@features/defective-goods/defectiveGoodTypes';

export const renderSeverityTag = (severity: DefectSeverity) => {
  switch (severity) {
    case 'critical':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/20">
          <CloseCircleOutlined className="text-[10px]" /> Hỏng hoàn toàn
        </span>
      );
    case 'major':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
          <ExclamationCircleOutlined className="text-[10px]" /> Mức độ Nặng
        </span>
      );
    case 'minor':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-light text-brand border border-border-brand/20">
          <InfoCircleOutlined className="text-[10px]" /> Mức độ Nhẹ
        </span>
      );
  }
};

export const renderStatusTag = (status: DefectiveGoodStatus) => {
  switch (status) {
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-status-success/10 text-status-success border border-status-success/20">
          <CheckCircleOutlined className="text-[10px]" /> Đã giải quyết
        </span>
      );
    case 'processing':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-light text-brand border border-border-brand/30">
          <SyncOutlined spin className="text-[10px]" /> Đang xử lý
        </span>
      );
    case 'closed':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-bg-neutral text-text-muted border border-border-divider">
          <CheckCircleOutlined className="text-[10px]" /> Đã đóng
        </span>
      );
    case 'pending':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/30">
          <ClockCircleOutlined className="text-[10px]" /> Chờ xử lý
        </span>
      );
  }
};

export const getDefectTypeLabel = (type: DefectType): string => {
  switch (type) {
    case 'broken_cracked':
      return 'Vỡ / nứt gạch';
    case 'chipped_edge':
      return 'Mẻ cạnh / sứt góc';
    case 'glaze_flaw':
      return 'Lỗi men / bọt khí';
    case 'tone_mismatch':
      return 'Lệch tone / sai màu';
    case 'warped_deformed':
      return 'Cong vênh / biến dạng';
    case 'moisture_stained':
      return 'Ẩm mốc / ố vàng';
    case 'other':
    default:
      return 'Khác';
  }
};

export const getSourceTypeLabel = (source: DefectSourceType): string => {
  switch (source) {
    case 'receipt':
      return 'Nhập hàng NCC';
    case 'issue':
      return 'Xuất kho bán hàng';
    case 'stocktake':
      return 'Kiểm kê định kỳ';
    case 'customer_return':
      return 'Khách hàng trả lại';
    case 'transfer':
      return 'Chuyển kho nội bộ';
    case 'manual':
    default:
      return 'Phát hiện tại kho';
  }
};

export const getResolutionLabel = (resolution: DefectResolution): string => {
  switch (resolution) {
    case 'quarantine_storage':
      return 'Lưu kho hư hỏng';
    case 'return_to_supplier':
      return 'Đề xuất trả lại NCC';
    case 'adjustment_writeoff':
      return 'Đề xuất điều chỉnh / tiêu huỷ';
    case 'pending_decision':
    default:
      return 'Chờ quyết định';
  }
};

