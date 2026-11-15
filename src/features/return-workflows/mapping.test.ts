import { describe, expect, it } from 'vitest';
import { mapDocument, mapOptions, mapTrace } from './mapping';
const item={_id:'item',productId:'product',qtyBase:'4',productNameSnapshot:'Tile'};
describe('native return contracts',()=>{
 it('maps stable embedded IDs and the latest inspection while retaining the source record',()=>{
  const doc={_id:'cr',documentNo:'CR-1',documentKind:'CUSTOMER_RETURN',workflowStatus:'INSPECTED',version:3,items:[item],inspections:[{returnLineId:'item',portions:[{eligibilityStatus:'PENDING',damageCause:'UNKNOWN',reason:'Unknown'}]},{returnLineId:'item',portions:[{eligibilityStatus:'CASE_REVIEW',damageCause:'NONE',reason:'Verified'}]}]};
  const view=mapDocument(doc);expect(view.lines?.[0]._id).toBe('item');expect(view.assessments).toHaveLength(1);expect(view.assessments?.[0].assessmentReason).toBe('Verified');expect(doc.items[0]).toBe(item);
 });
 it('uses the newest embedded plan without treating defect execution records as return inspections',()=>{
  const plan={_id:'old',documentNo:'PLAN-1',documentKind:'DISPOSITION',workflowStatus:'REJECTED',version:1,items:[item]};
  const result=mapDocument({_id:'defect',documentNo:'D-1',documentKind:'DEFECT_CASE',workflowStatus:'OPEN',version:4,items:[item],resolutionPlans:[plan,{...plan,_id:'new',workflowStatus:'SUBMITTED'}]});
  expect(result.dispositions?.[0].document._id).toBe('new');expect(result.dispositions?.[0].lines[0]._id).toBe('item');
 });
 it('maps typed ownership and quantities without reviving conversion collections',()=>{
  const result=mapOptions({warehouses:[],locations:[{_id:'bin',locationType:'CUSTODY'}],holdingPoints:[{_id:'point',locationId:'bin'}],balances:[{_id:'balance',holdingPointId:'point',batchId:'batch',qualityStatus:'PENDING',quantityBase:'4',ownerType:'CUSTOMER',ownerId:'customer'}],lots:[],customers:[{_id:'customer',name:'Actual customer'}],suppliers:[],sourceDocuments:[],sourceLines:[],permissions:['customer_return:inspect']});
  expect(result.balances[0]).toMatchObject({accountId:'point',lotId:'batch',qtyBase:'4',ownerType:'CUSTOMER'});expect(result.conversions).toEqual([]);expect(result.permissions).toEqual(['customer_return:inspect']);
 });
 it('maps exact stock movement strings from transaction arrays',()=>{
  const result=mapTrace({lot:{_id:'lot'},documents:[],items:[],history:[],evidence:[],reservations:[],movements:[{_id:'movement',quantityBase:'0.000001',fromBefore:'1',fromAfter:'0.999999'}]});expect(result.movements[0].qtyBase).toBe('0.000001');
 });
});

import { cartonSplitError } from './quantity';
describe('cartonSplitError', () => {
  it('accepts whole cartons, optionally plus the whole loose lot', () => {
    expect(cartonSplitError('500', 100, '50')).toBeUndefined();
    expect(cartonSplitError('550', '100', '50')).toBeUndefined();
    expect(cartonSplitError('1050', 100, '50')).toBeUndefined();
  });
  it('rejects cut cartons', () => {
    expect(cartonSplitError('540', 100, '50')).toMatch(/bội số của 100/);
    expect(cartonSplitError('30', 100, '0')).toMatch(/Không tự mở thùng/);
  });
  it('does not block when packaging is unknown', () => {
    expect(cartonSplitError('7', undefined, undefined)).toBeUndefined();
  });
});
