// Match the API's six-decimal quantity contract without floating-point rounding.
export function quantityUnits(value: string): bigint | undefined {
  if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
}
export function quantityError(value: string | undefined, maximum?: string, allowZero = false, whole = false): string | undefined {
  const quantity = quantityUnits(value || '');
  if (quantity === undefined || (allowZero ? quantity < 0n : quantity <= 0n)) return allowZero ? 'Nhập số không âm, tối đa 6 chữ số thập phân.' : 'Nhập số lớn hơn 0, tối đa 6 chữ số thập phân.';
  if (whole && quantity % 1000000n !== 0n) return 'Sản phẩm này cần số nguyên theo đơn vị gốc.';
  const cap = maximum === undefined ? undefined : quantityUnits(maximum);
  return cap !== undefined && quantity > cap ? `Số lượng vượt mức ${maximum} được hiển thị.` : undefined;
}
