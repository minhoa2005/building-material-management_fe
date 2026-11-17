import { expect, it } from 'vitest';
import { transferUnitChoices } from './unitChoices';
import type { TransferOptions } from './api';
it('offers the product base unit and allowed conversions, preferring the selected lot', () => {
  const options = {products:[{id:'p',baseUnit:'PIECE'}],units:[{code:'PIECE',name:'Viên'}],conversions:[
    {productId:'p',productBatchId:null,uom:{code:'THUNG',name:'Thùng'},basePerUnit:'4'},
    {productId:'p',productBatchId:'lot',uom:{code:'THUNG',name:'Thùng'},basePerUnit:'8'},
    {productId:'p',productBatchId:'other',uom:{code:'PALLET'},basePerUnit:'48'},
  ]} as TransferOptions;
  expect(transferUnitChoices(options,'p','lot')).toEqual([{code:'PIECE',name:'Viên',factor:'1'},{code:'THUNG',name:'Thùng',factor:'8'}]);
  expect(transferUnitChoices(options,'p')[1].factor).toBe('4');
  expect(transferUnitChoices(undefined,'p')).toEqual([]);
});
