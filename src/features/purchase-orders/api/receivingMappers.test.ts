import { describe, expect, it } from 'vitest';
import { inspectionContextDto, putawayContextDto, putawayTaskDto, receivingDocumentDto, receivingDocumentListDto, type NativeReceivingDocument } from './receivingMappers';

describe('receiving mappers', () => {
  it('joins inspection lines to the arrival and reads command products from related documents', () => {
    const result = receivingDocumentDto({
      _id: 'inspection', documentNo: 'INS', workflowStatus: 'CONFIRMED', version: 2,
      header: { purchaseOrderId: '' },
      arrival: { header: { purchaseOrderId: 'po', deliveredBy: 'Người giao - 0901234567' },
        items: [{ _id: 'arrival-line', purchaseOrderItemId: 'po-line' }] },
      items: [{ _id: 'inspection-line', lotId: 'lot', enteredQty: '2', qtyBase: '8', note: 'Ghi chú',
        details: { inspectedSourceLineId: 'arrival-line', ownershipDecision: 'CUSTODY', qualityCode: 'DAMAGED' } }],
      receipts: [{ _id: 'receipt' }], custodyReceipts: [{ _id: 'custody' }],
    });
    expect(result.header).toMatchObject({ delivererName: 'Người giao', delivererContact: '0901234567' });
    expect(result.lines?.[0].details).toMatchObject({ poLineId: 'po-line', disposition: 'PENDING', handlingNote: 'Ghi chú' });
    expect(result.goodsReceiptId).toBe('receipt');
    expect(result.custodyReceiptIds).toEqual(['custody']);
  });

  it('maps native PO items and warehouse location types', () => {
    const result = inspectionContextDto({
      purchaseOrder: { _id: 'po', version: 1, workflowStatus: 'OPEN', items: [{ _id: 'line', productId: 'product', baseUnitsPerUnit: '4' }] },
      quantities: [], locations: [{ _id: 'in', code: 'IN', locationType: 'RECEIVING' }],
    });
    expect(result.lines[0].conversionSnapshot).toBe('4');
    expect(result.locations[0].kind).toBe('RECEIVING');
    expect(putawayContextDto({ receiptId: 'receipt', receiptVersion: 2, tasks: [], items: [],
      locations: [{ _id: 'rack', code: 'RACK', locationType: 'STORAGE' }] }).locations[0].kind).toBe('STORAGE');
  });

  it('maps purchase receipt items through the purchase line and inspection result', () => {
    const result = receivingDocumentDto({
      _id: 'receipt', documentNo: 'GR', workflowStatus: 'POSTED', version: 3, header: { purchaseOrderId: 'po' },
      items: [{ _id: 'receipt-line', lotId: 'lot', enteredQty: '2', enteredUnit: 'BOX', qtyBase: '8', purchaseOrderItemId: 'po-line',
        destinationLocationId: 'yard', inspectionResult: { qualityCode: 'GOOD', packagingCondition: 'SEALED', handlingNote: 'Nguyên đai' } }],
    });
    expect(result.lines?.[0]).toMatchObject({ enteredUomCodeSnapshot: 'BOX', details: {
      poLineId: 'po-line', receivingLocationId: 'yard', qualityCode: 'GOOD', packagingCondition: 'SEALED',
      handlingNote: 'Nguyên đai', disposition: 'ACCEPT', keptOnSite: false,
    } });
    expect(result.goodsReceiptId).toBeUndefined();
  });

  it('exposes native putaway items as lines', () => {
    const line = { _id: 'line', unplannedQtyBase: '4', placementVersion: 1, sourceBalanceVersion: 2 };
    expect(putawayContextDto({ receiptId: 'receipt', receiptVersion: 2, tasks: [], items: [line], locations: [] } as never).lines)
      .toEqual([line]);
    const task = putawayTaskDto({ _id: 'task', items: [{ _id: 'task-line', remainingQtyBase: '3', actualQtyBase: '1' }] } as never);
    expect(task.lines).toEqual([{ _id: 'task-line', remainingQtyBase: '3', actualQtyBase: '1' }]);
  });

  it('handles documents without arrival, or with null entries safely', () => {
    const result = receivingDocumentDto({
      _id: 'inspection-no-arrival',
      documentNo: 'INS-2',
      workflowStatus: 'COMPLETED',
      version: 1,
      // Deliberately malformed native header: the mapper must supply the missing PO reference.
      header: {} as NativeReceivingDocument['header'],
    });
    expect(result._id).toBe('inspection-no-arrival');
    expect(result.header.purchaseOrderId).toBe('');
    expect(result.goodsReceiptId).toBeUndefined();
    expect(result.custodyReceiptIds).toBeUndefined();

    const listResult = receivingDocumentListDto({
      data: {
        items: [
          {
            _id: 'ins-1',
            documentNo: 'INS-1',
            workflowStatus: 'COMPLETED',
            version: 1,
            header: {},
          },
          null as never,
        ],
      },
    } as never);
    expect(listResult.data?.items).toHaveLength(1);
    expect(listResult.data?.items?.[0]._id).toBe('ins-1');
  });
});
