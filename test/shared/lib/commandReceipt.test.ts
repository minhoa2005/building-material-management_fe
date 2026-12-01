import { describe, expect, it } from 'vitest';
import { commandError, refOf, uncertainCommand } from '@shared/lib/commandReceipt';

describe('command receipts', () => {
  it('reads result references by document type', () => {
    const result = { id: 'inspection', version: 2, workflowStatus: 'CONFIRMED', resultRefs: [
      { documentType: 'custody_receipts', documentId: 'hold' }, { documentType: 'goods_receipts', documentId: 'receipt' },
    ] };
    expect(refOf(result, 'goods_receipts')).toBe('receipt');
    expect(refOf(result, 'custody_receipts')).toBe('hold');
    expect(refOf({ ...result, resultRefs: [] }, 'goods_receipts')).toBeUndefined();
  });

  it('treats only server or network failures as uncertain', () => {
    expect(uncertainCommand({ status: 500 })).toBe(true);
    expect(uncertainCommand({ status: 408 })).toBe(true);
    expect(uncertainCommand({ status: 'FETCH_ERROR', error: 'offline' })).toBe(true);
    expect(uncertainCommand({ status: 'PARSING_ERROR', originalStatus: 502 })).toBe(true);
    expect(uncertainCommand({ status: 'PARSING_ERROR', originalStatus: 200 })).toBe(true);
    expect(uncertainCommand({ status: 'PARSING_ERROR', originalStatus: 409 })).toBe(false);
    expect(uncertainCommand({ status: 409, data: { message: 'Phiên bản đã đổi' } })).toBe(false);
    expect(uncertainCommand({ status: 400 })).toBe(false);
  });

  it('prefers the server message', () => {
    expect(commandError({ status: 409, data: { message: 'Phiên bản đã đổi' } }, 'Mặc định')).toBe('Phiên bản đã đổi');
    expect(commandError({ status: 'FETCH_ERROR' }, 'Mặc định')).toBe('Mặc định');
  });
});
