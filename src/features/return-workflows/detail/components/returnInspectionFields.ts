export const inspectionQualityOptions = [
  { value: 'GOOD', label: 'Đạt chuẩn' },
  { value: 'DAMAGED', label: 'Hư hỏng' },
];

export const inspectionPackagingOptions = [
  { value: 'SEALED', label: 'Nguyên thùng' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
  { value: 'OPENED', label: 'Đã mở thùng' },
  { value: 'TORN', label: 'Rách vỡ bao bì' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
];

export function inspectionPackagingState(condition?: string) {
  return condition === 'SEALED' ? 'SEALED' : condition === 'LOOSE' ? 'LOOSE' : 'OPEN';
}
