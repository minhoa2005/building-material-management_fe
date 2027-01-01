import { isReceiptCreateKindVisible } from '@config/salesVisibility';
import type { GoodsReceiptKind } from '@shared/types/receipts/receipt.types';

const readPermission: Partial<Record<GoodsReceiptKind, string>> = {
  PURCHASE: 'goods_receipt_inspection:read',
  CUSTOMER_RETURN: 'customer_return:read',
  FAILED_DELIVERY: 'failed_delivery:read',
  OTHER: 'goods_receipt_other:read',
};
export const receiptReadPermissions = Object.values(readPermission);

export function canReadReceiptKind(kind: string, permissions: readonly string[]) {
  return Object.hasOwn(readPermission, kind) && permissions.includes(readPermission[kind as GoodsReceiptKind]!);
}

export function canCreateReceiptKind(kind: string, permissions: readonly string[]) {
  return Object.hasOwn(receiptCreatePermission, kind) && isReceiptCreateKindVisible(kind)
    && permissions.includes(receiptCreatePermission[kind as GoodsReceiptKind]);
}
export const receiptCreatePermission: Record<GoodsReceiptKind, string> = {
  PURCHASE: 'goods_receipt_inspection:create',
  CUSTOMER_RETURN: 'customer_return:post',
  FAILED_DELIVERY: 'failed_delivery:post',
  TRANSFER: 'stock_transfer:receive',
  OTHER: 'goods_receipt_other:create',
};

