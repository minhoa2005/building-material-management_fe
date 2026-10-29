import type { StocktakeStatus } from '@features/stocktakes/types';

export type StocktakeFilterTab = 'all' | 'uncounted' | 'discrepancy' | 'matched';
export type StocktakeRound = 'round1' | 'round2';

export interface StocktakeStatusMeta {
  label: string;
  color: 'default' | 'processing' | 'warning' | 'purple' | 'success';
  description: string;
  step: number;
}

export const STOCKTAKE_STATUS_META: Record<StocktakeStatus, StocktakeStatusMeta> = {
  draft: {
    label: 'Nháp',
    color: 'default',
    description: 'Chưa chốt số dư sổ sách tại cut-off',
    step: 1,
  },
  locked_book: {
    label: 'Đã chốt sổ sách',
    color: 'processing',
    description: 'Đã chụp & khóa số dư tồn tại cut-off, sẵn sàng đếm',
    step: 2,
  },
  in_progress: {
    label: 'Đang đếm',
    color: 'processing',
    description: 'Đang ghi nhận số lượng đếm thực tế hiện trường',
    step: 3,
  },
  counted: {
    label: 'Đã đếm xong',
    color: 'warning',
    description: 'Hoàn tất các lượt đếm, chờ đối soát & xử lý chênh lệch',
    step: 4,
  },
  adjustment_created: {
    label: 'Đã tạo điều chỉnh',
    color: 'purple',
    description: 'Đã lập phiếu yêu cầu điều chỉnh tồn kho chờ Owner duyệt',
    step: 5,
  },
  completed: {
    label: 'Hoàn tất',
    color: 'success',
    description: 'Đợt kiểm kê đã kết thúc và đối soát thành công',
    step: 6,
  },
};

export const COMMON_DEFECT_REASONS = [
  'Vỡ khi nâng hạ/di chuyển kệ cao',
  'Rạn nứt chân chim do ẩm dột kho bãi',
  'Thừa do đợt nhập hàng trước đếm sót góc trong',
  'Mẻ góc trong quá trình kéo pallet ngoài trời',
  'Bể góc bao bì khi dỡ kiện pallet trên xe nâng',
  'Xếp nhầm vị trí ô kệ bên cạnh',
  'Hàng mẫu lấy cho khách chưa ghi sổ',
  'Khác (ghi rõ)',
];

export interface StocktakeCountItemUpdate {
  count1Boxes?: number;
  count1Pieces?: number;
  count2Boxes?: number;
  count2Pieces?: number;
  defectReason?: string;
}

export interface StocktakeDetailMetrics {
  totalLines: number;
  countedLines: number;
  uncountedLines: number;
  discrepancyLines: number;
  matchedLines: number;
  progressPercent: number;
  totalBookBoxes: number;
  totalActualBoxes: number;
  totalDiffBoxes: number;
  totalDiffSqm: number;
  totalDiffValue: number;
  accuracyRatePercent: number;
}

