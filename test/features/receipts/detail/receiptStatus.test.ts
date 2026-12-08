// PLAN_chuan_hoa_trang_thai_2026-12-08.md S3: receipt statuses read Nháp / Sẵn sàng / Hoàn tất, plus Đã đảo / Đã hủy.
import { describe, expect, it } from 'vitest';
import { getReceiptStatusTag } from '@features/receipts/detail/utils';

describe('getReceiptStatusTag', () => {
  it.each([
    ['DRAFT', 'Nháp'],
    ['PENDING_APPROVAL', 'Chờ duyệt'],
    ['APPROVED', 'Sẵn sàng'],
    ['POSTED', 'Hoàn tất'],
    ['REVERSED', 'Đã đảo'],
    ['CANCELLED', 'Đã hủy'],
  ])('%s → %s', (status, label) => {
    expect(getReceiptStatusTag(status).label).toBe(label);
  });
});
