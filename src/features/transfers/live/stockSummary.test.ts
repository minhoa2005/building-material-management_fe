import { expect, it } from 'vitest';
import type { TransferOptions } from './api';
import { productsWithSourceStock, transferStockSummary } from './stockSummary';

function fixture(): TransferOptions {
  return {
    warehouses: [], sourceWarehouseIds: [],
    products: [{id:'tile',sku:'T1',name:'Tile',baseUnit:'PIECE',isActive:true}],
    locations: [{id:'storage',warehouseId:'wh',code:'A',locationType:'STORAGE',isActive:true}, {id:'stage',warehouseId:'wh',code:'B',locationType:'STAGING',isActive:true}],
    holdingPoints: [{id:'point',locationId:'storage',type:'LOCATION'}, {id:'staging',locationId:'stage',type:'LOCATION'}],
    batches: [{id:'a',productId:'tile',manufacturerLot:'A',piecesPerCarton:4,identificationStatus:'VERIFIED'}, {id:'b',productId:'tile',manufacturerLot:'B',piecesPerCarton:8,identificationStatus:'VERIFIED'}],
    balances: [{id:'one',version:1,holdingPointId:'point',batchId:'a',quantityBase:'240',availableQtyBase:'192',qualityStatus:'GOOD',ownerType:'STORE'},
      {id:'two',version:1,holdingPointId:'point',batchId:'b',quantityBase:'160',availableQtyBase:'80',qualityStatus:'GOOD',ownerType:'STORE'}],
    units: [{id:'box',code:'THUNG',name:'Thùng',isCarton:true}, {id:'pallet',code:'PALLET',name:'Pallet'}],
    conversions: [{id:'p',productId:'tile',productBatchId:null,uom:{code:'PALLET'},basePerUnit:'80'},
      {id:'pa',productId:'tile',productBatchId:'a',uom:{code:'PALLET'},basePerUnit:'48'}],
  };
}
it('sums quantities using each lot conversion, with batch overrides ahead of product defaults', () => {
  expect(transferStockSummary(fixture(),'tile')).toEqual([
    {unit:'Viên',onHand:'400',available:'272'}, {unit:'Thùng',onHand:'80',available:'58'}, {unit:'Pallet',onHand:'7',available:'5'},
  ]);
  expect(transferStockSummary(fixture(),'tile','b')[1]).toEqual({unit:'Thùng',onHand:'20',available:'10'});
});
it('excludes damaged, custody and staging balances from transferable stock', () => {
  const data=fixture();
  const row=data.balances[0];
  data.balances.push({...row,id:'damaged',qualityStatus:'DAMAGED'}, {...row,id:'custody',ownerType:'CUSTOMER'}, {...row,id:'staged',holdingPointId:'staging'});
  expect(transferStockSummary(data,'tile')[0].onHand).toBe('400');
});
it('shows missing conversion instead of assuming pallet size or mixing partial converted totals', () => {
  const data=fixture();data.conversions=data.conversions?.filter(row=>row.productBatchId==='a');
  expect(transferStockSummary(data,'tile')[2]).toEqual({unit:'Pallet',onHand:null,available:null});
  expect(transferStockSummary(data,'tile','a')[2].onHand).toBe('5');
  data.products[0].baseUnit='M2';
  expect(transferStockSummary(data,'tile')[1].onHand).toBeNull();
});
it('formats exact large totals and marks truncated fractions without inflating stock', () => {
  const data=fixture();data.balances=data.balances.slice(0,1);
  data.balances[0].quantityBase='9007199254740993';data.balances[0].availableQtyBase='-1';
  expect(transferStockSummary(data,'tile')[0]).toEqual({unit:'Viên',onHand:'9.007.199.254.740.993',available:'0'});
  data.balances[0].quantityBase='1';
  expect(transferStockSummary(data,'tile')[2].onHand).toBe('≈ 0,02');
});
it('distinguishes zero stock from an unconfigured conversion', () => {
  const data=fixture();data.balances=[];
  expect(transferStockSummary(data,'tile','b')).toEqual([
    {unit:'Viên',onHand:'0',available:'0'}, {unit:'Thùng',onHand:'0',available:'0'}, {unit:'Pallet',onHand:'0',available:'0'},
  ]);
  expect(transferStockSummary(data,'missing')).toEqual([]);
});
it('offers only products with free storage stock at the source warehouse', () => {
  const data=fixture();
  data.products.push({id:'empty',sku:'E1',name:'Empty',baseUnit:'PIECE',isActive:true},{id:'held',sku:'H1',name:'Held',baseUnit:'PIECE',isActive:true});
  data.batches.push({id:'h',productId:'held',manufacturerLot:'H',piecesPerCarton:4,identificationStatus:'VERIFIED'});
  data.balances.push({id:'h1',version:1,holdingPointId:'point',batchId:'h',quantityBase:'10',availableQtyBase:'0',qualityStatus:'GOOD',ownerType:'STORE'});
  expect([...productsWithSourceStock(data)]).toEqual(['tile']);
  data.balances.forEach(row=>{row.lockedByStocktake=true;});
  expect(productsWithSourceStock(data).size).toBe(0);
});
