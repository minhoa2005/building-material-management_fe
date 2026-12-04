import type { GoodsReceiptKind } from '@shared/types/receipts/receipt.types';

export const receiptReadPermissions = ['goods_receipt_inspection:read', 'customer_return:read', 'failed_delivery:read', 'stock_transfer:read', 'goods_receipt_other:read'];
export const receiptCreatePermission: Record<GoodsReceiptKind, string> = {
  PURCHASE: 'goods_receipt_inspection:create',
  CUSTOMER_RETURN: 'customer_return:post',
  FAILED_DELIVERY: 'failed_delivery:post',
  TRANSFER: 'stock_transfer:receive',
  OTHER: 'goods_receipt_other:create',
};

