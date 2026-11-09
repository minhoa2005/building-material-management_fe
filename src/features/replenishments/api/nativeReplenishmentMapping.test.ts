import { describe, expect, it } from 'vitest';
import { adaptReplenishmentDetail } from './nativeReplenishmentMapping';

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
});
