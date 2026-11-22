export const requiredRule = [{ required: true, message: 'Vui lòng nhập thông tin' }];

const DECIMAL = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

export const quantityRules = [
  ...requiredRule,
  { pattern: DECIMAL, message: 'Nhập số không âm, dùng dấu chấm cho phần thập phân' },
];
