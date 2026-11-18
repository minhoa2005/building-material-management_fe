import { describe, expect, it } from 'vitest';
import { presentMove, presentMoveOptions } from './presentation';

const document = (): Parameters<typeof presentMove>[0] => ({
  id: 'to', _id: 'to', documentNo: 'TO-1', workflowStatus: 'OPEN', version: 1,
  createdBy: 'user', createdAt: '2026-11-07', header: { warehouseId: 'wh', reason: 'move' },
  items: [{ _id: 'line', lineNo: 1, productNameSnapshot: 'Tile', lotId: 'lot', enteredUnit: 'PIECE',
    enteredQty: '4', qtyBase: '4', details: { sourceBalanceId: 'balance', sourceBalanceVersion: 1, fromLocationId: 'a', toLocationId: 'b' } }],
});

describe('BF03 committed quantities', () => {
  it('never displays an unposted plan as actual stock movement', () => {
    expect(presentMove(document()).lines[0]).toMatchObject({ actualQtyBase: '0', remainingQtyBase: '4' });
  });
  it('renders integer movement strings without a trailing decimal point', () => {
    const value = document();
    value.transactions = [{ _id: 'posting', occurredAt: '2026-11-07', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '4' }] }];
    expect(presentMove(value).lines[0].actualQtyBase).toBe('4');
  });
  it('sums ledger quantities exactly without floating point conversion', () => {
    const value = document();
    value.transactions = [{ _id: 'posting', occurredAt: '2026-11-07', operation: 'RELOCATE', movements: [{ sourceLineId: 'line', quantityBase: '0.1' }, { sourceLineId: 'line', quantityBase: '0.2' }] }];
    expect(presentMove(value).lines[0]).toMatchObject({ actualQtyBase: '0.3', remainingQtyBase: '3.7' });
  });
});

it('retains exact progress and every trip performer in a partial order', () => {
  const value = document(); value.workflowStatus = 'PARTIAL';
  value.transactions = [{ _id: 'first', occurredAt: '2026-11-17', operation: 'RELOCATE', performedByName: 'Warehouse Staff', movements: [{ sourceLineId: 'line', quantityBase: '1' }] }, { _id: 'second', occurredAt: '2026-11-17', operation: 'RELOCATE', performedByName: 'Warehouse Staff', movements: [{ sourceLineId: 'line', quantityBase: '1' }] }];
  expect(presentMove(value).lines[0]).toMatchObject({ actualQtyBase: '2', remainingQtyBase: '2' });
  expect(presentMove(value).postings.map(p => p.performedByName)).toEqual(['Warehouse Staff', 'Warehouse Staff']);
});

const options = (): Parameters<typeof presentMoveOptions>[0] => ({warehouses:[],locations:[{id:'loc',code:'A',locationType:'STORAGE',isAllocatable:true}],holdingPoints:[{id:'point',locationId:'loc'}],balances:[{id:'stock',version:1,holdingPointId:'point',batchId:'batch',quantityBase:'8',qualityStatus:'GOOD',ownerType:'STORE',packagingPortions:[{packagingState:'SEALED'}]}],batches:[{id:'batch',productId:'product',manufacturerLot:'L1',piecesPerCarton:4,identificationStatus:'VERIFIED'}],products:[{id:'product',name:'Gạch',sku:'SP1',baseUnit:'Viên',isActive:true}],units:[{id:'piece',code:'Viên',isCarton:false},{id:'box',code:'BOX',isCarton:true}],conversions:[]});
it('never invents a carton conversion from packaging alone',()=>{expect(presentMoveOptions(options()).balances[0].units.map(u=>u.unit)).toEqual(['Viên']);});
it('sums real sealed cartons and separates open contents from loose stock without using the current carton conversion',()=>{
 const d=options();d.balances[0].quantityBase='31';d.batches![0].piecesPerCarton=100;
 d.balances[0].packagingPortions=[
  {packagingState:'SEALED',sealedPackCount:2,quantityBase:'8'},
  {packagingState:'SEALED',sealedPackCount:3,quantityBase:'12'},
  {packagingState:'OPEN',quantityBase:'5'},
  {packagingState:'OPEN',quantityBase:'2'},
  {packagingState:'LOOSE',quantityBase:'4'},
 ];
 expect(presentMoveOptions(d).balances[0].packaging).toEqual({sealedCartons:'5',openQtyBase:'7',looseQtyBase:'4'});
});
it('shows known zeros and sums open quantities exactly',()=>{
 const d=options();d.balances[0].quantityBase='0.3';
 d.balances[0].packagingPortions=[{packagingState:'OPEN',quantityBase:'0.1'},{packagingState:'OPEN',quantityBase:'0.2'}];
 expect(presentMoveOptions(d).balances[0].packaging).toEqual({sealedCartons:'0',openQtyBase:'0.3',looseQtyBase:'0'});
});
it('does not fabricate zeros or carton counts from incomplete or inconsistent historical packaging',()=>{
 for(const portions of [undefined,[],[{packagingState:'SEALED',quantityBase:'8'}],[{packagingState:'LOOSE',quantityBase:'7'}],[{packagingState:'OPEN'}],[{packagingState:'OTHER',quantityBase:'8'}]]){
  const d=options();d.balances[0].packagingPortions=portions;
  expect(presentMoveOptions(d).balances[0].packaging).toBeUndefined();
 }
});
it('uses active server UOM codes and matching lot carton conversion',()=>{const d=options();d.conversions=[{productId:'product',productBatchId:'other',uomId:'box',basePerUnit:'6'},{productId:'product',productBatchId:'batch',uomId:'box',basePerUnit:'4.000'}];expect(presentMoveOptions(d).balances[0]).toMatchObject({baseUnit:'Viên',sealedOnly:true,units:[{unit:'Viên',basePerUnit:'1',isCarton:false},{unit:'BOX',basePerUnit:'4',isCarton:true}]});});

it('shows warehouse and location names while preserving command IDs',()=>{
 const value=document();value.warehouse={id:'wh',code:'K-GACH-01',name:'Kho gạch trung tâm'};
 value.items[0].fromLocation={id:'a',code:'G-01-2',name:'Ô AP6601 · A02'};value.items[0].toLocation={id:'b',code:'G-04-1',name:'Ô AP6603 · A01'};value.items[0].lot={id:'lot',manufacturerLot:'LOT-01'};
 const result=presentMove(value);expect(result.warehouseName).toBe('Kho gạch trung tâm');
 expect(result.lines[0]).toMatchObject({fromLocationId:'a',toLocationId:'b',fromLocationCode:'G-01-2',toLocationCode:'G-04-1',fromLocationLabel:'Ô AP6601 · A02',toLocationLabel:'Ô AP6603 · A01',lot:{manufacturerLot:'LOT-01'}});
});
it('uses descriptive missing-reference labels instead of leaking IDs',()=>{
 const result=presentMove(document());expect(result.warehouseName).toBe('Kho không còn trong danh mục');expect(result.lines[0].fromLocationLabel).toBe('Vị trí nguồn không còn trong danh mục');expect(result.lines[0].toLocationLabel).toBe('Vị trí đích không còn trong danh mục');expect(result.lines[0].lot?.manufacturerLot).toBe('Chưa xác định lô');
});
