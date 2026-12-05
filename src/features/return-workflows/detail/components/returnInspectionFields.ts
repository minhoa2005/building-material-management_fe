export const inspectionQualityOptions = [
  { value: 'GOOD', label: 'Đạt chuẩn' },
  { value: 'DAMAGED', label: 'Hư hỏng' },
];

export const inspectionPackagingOptions = [
  { value: 'SEALED', label: 'Bao bì nguyên' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
  { value: 'OPENED', label: 'Bao bì đã mở' },
  { value: 'TORN', label: 'Rách vỡ bao bì' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
];

export function inspectionPackagingState(condition?: string) {
  return condition === 'SEALED' ? 'SEALED' : condition === 'LOOSE' ? 'LOOSE' : 'OPEN';
}
