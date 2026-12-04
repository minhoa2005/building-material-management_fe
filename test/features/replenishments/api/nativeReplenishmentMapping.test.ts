import { describe, expect, it } from 'vitest';
import { adaptReplenishmentDetail, adaptReplenishmentListItem } from '@features/replenishments/api/nativeReplenishmentMapping';

describe('native RR detail mapping', () => {
  it('preserves source identity and the full saved coverage snapshot without granting linked-document access', () => {
    const detail = adaptReplenishmentDetail({ _id:'rr', documentNo:'RR-1', workflowStatus:'DRAFT',version:1,createdBy:'worker',createdAt:'2026-11-07',
      header:{warehouseId:'warehouse',neededOn:'2026-12-01',triggerReason:'Test'},items:[{_id:'line',lineNo:1,productId:'tile',enteredUnit:'PIECE',enteredQty:'5',qtyBase:'5',baseUnitSnapshot:'PIECE',baseUnitsPerUnit:'1',
        details:{triggerType:'SALES_SHORTAGE',source:{triggerType:'SALES_SHORTAGE',documentType:'sales_orders',documentId:'so',itemId:'so-line',version:1,salesOrderItemId:'so-line'},
          evaluationKey:'hash',remainingDemandQtySnapshot:'20',reservedForDemandQtySnapshot:'10',onHandCoverageQtySnapshot:'2',incomingCoverageQtySnapshot:'3',pendingRequestCoverageQtySnapshot:'0',suggestedQty:'5',minimumQtySnapshot:'4',targetQtySnapshot:'8'}}] });
    expect(detail.lines[0].source.sourceSalesOrderLineId).toBe('so-line');
    expect(detail.lines[0].source.references[0]).toMatchObject({id:'so',lineId:'so-line',access:'UNAVAILABLE'});
    expect(detail.lines[0].evaluationSnapshot).toMatchObject({remainingDemandQtyBase:'20',reservedForDemandQtyBase:'10',onHandCoverageQtyBase:'2',incomingCoverageQtyBase:'3',suggestedQtyBase:'5',minimumQtyBase:'4',targetQtyBase:'8'});
  });

  it('correctly maps approval itemDecisions to lines with lineId and approvedQtyBase', () => {
    const detail = adaptReplenishmentDetail({
      _id: 'rr-approved',
      documentNo: 'RR-20261111-0001',
      workflowStatus: 'APPROVED',
      version: 2,
      createdBy: 'worker-1',
      createdAt: '2026-11-11T10:00:00.000Z',
      header: {
        warehouseId: 'wh-1',
        neededOn: '2026-11-20',
        triggerReason: 'Need tiles',
        latestDecisionId: 'appr-1',
      },
      items: [
        {
          _id: 'item-101',
          lineNo: 1,
          productId: 'prod-1',
          enteredUnit: 'BOX',
          enteredQty: '10',
          qtyBase: '14.4',
          baseUnitSnapshot: 'SQM',
          baseUnitsPerUnit: '1.44',
          approvedQtyBase: '14.4',
        },
      ],
      approvals: [
        {
          _id: 'appr-1',
          subjectRevision: 2,
          decision: 'APPROVE',
          requestedBy: 'worker-1',
          decidedBy: 'owner-1',
          decidedAt: '2026-11-11T10:30:00.000Z',
          reason: 'Duyệt đủ theo đề xuất',
          itemDecisions: [
            {
              itemId: 'item-101',
              approvedQtyBase: '14.4',
              outcome: 'APPROVE',
              reason: 'Duyệt đủ',
            },
          ],
        },
      ],
    });

    expect(detail.lines[0].approvedQtyBase).toBe('14.4');
    expect(detail.approvalHistory).toHaveLength(1);
    expect(detail.approvalHistory[0].lines).toBeDefined();
    expect(detail.approvalHistory[0].lines).toHaveLength(1);
    expect(detail.approvalHistory[0].lines![0]).toEqual({
      lineId: 'item-101',
      approvedQtyBase: '14.4',
      outcome: 'APPROVE',
      reason: 'Duyệt đủ',
    });
  });

  it('maps cancellation metadata including cancelledByUser, cancelledAt, and cancelReason', () => {
    const detail = adaptReplenishmentDetail({
      _id: 'rr-cancelled',
      documentNo: 'RR-20261125-0001',
      workflowStatus: 'CANCELLED',
      version: 3,
      createdBy: 'worker-1',
      createdAt: '2026-11-25T08:00:00.000Z',
      cancelReason: 'Khách hủy đơn nên không cần nhập bổ sung',
      cancelledAt: '2026-11-25T10:15:00.000Z',
      cancelledBy: 'owner-1',
      cancelledByUser: { id: 'owner-1', fullName: 'Nguyễn Văn Chủ' },
      header: {
        warehouseId: 'wh-1',
        neededOn: '2026-11-30',
        triggerReason: 'Bổ sung theo đơn',
      },
      items: [],
    });

    expect(detail.cancelReason).toBe('Khách hủy đơn nên không cần nhập bổ sung');
    expect(detail.cancelledAt).toBe('2026-11-25T10:15:00.000Z');
    expect(detail.cancelledBy).toEqual({
      id: 'owner-1',
      fullName: 'Nguyễn Văn Chủ',
    });
  });

  it('maps missing snapshot fields to null instead of defaulting to 0 when evaluatedAt is present', () => {
    const detail = adaptReplenishmentDetail({
      _id: 'rr-new',
      documentNo: 'RR-NEW-1',
      workflowStatus: 'DRAFT',
      version: 1,
      createdBy: 'worker',
      createdAt: '2026-11-11',
      header: { warehouseId: 'wh-1', neededOn: '2026-11-20', triggerReason: 'Restock' },
      items: [
        {
          _id: 'line-1',
          lineNo: 1,
          productId: 'tile-1',
          enteredUnit: 'PIECE',
          enteredQty: '10',
          qtyBase: '10',
          baseUnitSnapshot: 'PIECE',
          baseUnitsPerUnit: '1',
          details: {
            evaluatedAt: '2026-11-11T12:00:00.000Z',
            availableQtySnapshot: '15',
            independentNeedConfirmed: true,
            independentNeedReason: 'Nhu cầu đột xuất',
          },
        },
      ],
    });
    expect(detail.lines[0].independentNeedConfirmed).toBe(true);
    expect(detail.lines[0].independentNeedReason).toBe('Nhu cầu đột xuất');
    expect(detail.lines[0].evaluationSnapshot.suggestedQtyBase).toBeNull();
    expect(detail.lines[0].evaluationSnapshot.remainingDemandQtyBase).toBeNull();
    expect(detail.lines[0].evaluationSnapshot.reservedForDemandQtyBase).toBeNull();
    expect(detail.lines[0].evaluationSnapshot.onHandCoverageQtyBase).toBeNull();
    expect(detail.lines[0].evaluationSnapshot.availableQtyBase).toBe('15');
  });

  it('maps purchaseLineLinks, closure metadata, and hasRemainingForPo from native payloads', () => {
    const detail = adaptReplenishmentDetail({
      _id: 'rr-closed-1',
      documentNo: 'RR-CLOSED-1',
      workflowStatus: 'CLOSED',
      version: 4,
      createdBy: 'worker-1',
      createdAt: '2026-11-25T08:00:00.000Z',
      closureReason: 'Không cần đặt thêm phần dư',
      closedAt: '2026-11-26T09:00:00.000Z',
      closedBy: 'acc-1',
      closedByUser: { id: 'acc-1', fullName: 'Nguyễn Kế Toán' },
      header: { warehouseId: 'wh-1', neededOn: '2026-11-30', triggerReason: 'Bổ sung' },
      items: [],
      purchaseOrders: [{ _id: 'po-1', documentNo: 'PO-1', workflowStatus: 'COMPLETED' }],
      purchaseLineLinks: [
        {
          id: 'po-1:poline-1',
          replenishmentLineId: 'rrline-1',
          purchaseLineId: 'poline-1',
          linkedQtyBase: '100',
          receivedQtyBase: '100',
          purchaseOrder: {
            id: 'po-1',
            documentKind: 'PO',
            access: 'READABLE',
            documentNo: 'PO-1',
            workflowStatus: 'COMPLETED',
          },
        },
      ],
    });

    expect(detail.closureReason).toBe('Không cần đặt thêm phần dư');
    expect(detail.closedAt).toBe('2026-11-26T09:00:00.000Z');
    expect(detail.closedBy).toEqual({ id: 'acc-1', fullName: 'Nguyễn Kế Toán' });
    expect(detail.purchaseLineLinks).toHaveLength(1);
    expect(detail.purchaseLineLinks[0].receivedQtyBase).toBe('100');
  });

  it('preserves UNAVAILABLE PO access on purchaseReferences and purchaseLineLinks', () => {
    const detail = adaptReplenishmentDetail({
      _id: 'rr-sales-1',
      documentNo: 'RR-SALES-1',
      workflowStatus: 'APPROVED',
      version: 2,
      createdBy: 'sales-1',
      createdAt: '2026-11-25T08:00:00.000Z',
      header: { warehouseId: 'wh-1', neededOn: '2026-11-30', triggerReason: 'Bổ sung' },
      items: [],
      purchaseOrders: [{ _id: 'po-1', documentNo: 'PO-1', workflowStatus: 'OPEN', access: 'UNAVAILABLE' }],
      purchaseLineLinks: [
        {
          id: 'po-1:poline-1',
          replenishmentLineId: 'rrline-1',
          purchaseLineId: 'poline-1',
          linkedQtyBase: '40',
          receivedQtyBase: '0',
          purchaseOrder: {
            id: 'po-1',
            documentKind: 'PO',
            access: 'UNAVAILABLE',
            documentNo: 'PO-1',
            workflowStatus: 'OPEN',
          },
        },
      ],
    });

    expect(detail.purchaseReferences[0].access).toBe('UNAVAILABLE');
    expect(detail.purchaseLineLinks[0].purchaseOrder?.access).toBe('UNAVAILABLE');
  });

  it('marks needsRevision only on a DRAFT list item that carries a latestDecisionId', () => {
    const base = {
      _id: 'rr-1',
      documentNo: 'RR-1',
      version: 2,
      createdBy: 'worker-1',
      createdAt: '2026-12-02T08:00:00.000Z',
      header: { warehouseId: 'wh-1', neededOn: '2026-12-05', triggerReason: 'Bổ sung' },
      items: [],
    };
    expect(adaptReplenishmentListItem({
      ...base,
      workflowStatus: 'DRAFT',
      header: { ...base.header, latestDecisionId: 'dec-1' },
    }).needsRevision).toBe(true);
    expect(adaptReplenishmentListItem({ ...base, workflowStatus: 'DRAFT' }).needsRevision).toBe(false);
    expect(adaptReplenishmentListItem({
      ...base,
      workflowStatus: 'SUBMITTED',
      header: { ...base.header, latestDecisionId: 'dec-1' },
    }).needsRevision).toBe(false);
  });
});
