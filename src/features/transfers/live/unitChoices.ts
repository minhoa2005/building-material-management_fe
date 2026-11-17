import type { TransferOptions } from './api';

export function transferUnitChoices(options: TransferOptions | undefined, productId: string, lotId = '') {
  const product = options?.products.find(row => row.id === productId);
  if (!product) return [];
  const choices = [{code: product.baseUnit, name: options?.units?.find(row => row.code === product.baseUnit)?.name || product.baseUnit, factor: '1'}];
  const conversions = (options?.conversions ?? []).filter(row => row.productId === productId && (!row.productBatchId || row.productBatchId === lotId));
  // A batch conversion takes precedence over the product default for the same unit.
  for (const row of [...conversions.filter(row => row.productBatchId), ...conversions.filter(row => !row.productBatchId)]) {
    const code = row.uom?.code;
    if (code && !choices.some(choice => choice.code === code)) choices.push({code, name: row.uom?.name || code, factor: row.basePerUnit});
  }
  return choices;
}
