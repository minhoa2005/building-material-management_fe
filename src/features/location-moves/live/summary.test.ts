import {expect,it} from 'vitest';
import {presentMoveSummary} from './presentation';
import {presentTransferSummary} from '@features/transfers/live/presentation';
it('renders movement summaries without loading line arrays, versions or execution metadata',()=>{
  expect(presentMoveSummary({id:'move',_id:'move',documentNo:'LCV-1',workflowStatus:'PARTIAL',createdAt:'2026-11-17',header:{warehouseId:'wh'},warehouse:{id:'wh',code:'KG1',name:'Kho 1'}}))
    .toEqual({id:'move',documentNo:'LCV-1',workflowStatus:'PARTIAL',createdAt:'2026-11-17',warehouseId:'wh',warehouseName:'Kho 1'});
});
it('renders transfer summaries without fetching products or nested document items',()=>{
  expect(presentTransferSummary({id:'transfer',_id:'transfer',documentNo:'YC-1',workflowStatus:'APPROVED',createdAt:'2026-11-17',header:{sourceWarehouseId:'a',destinationWarehouseId:'b'},sourceWarehouse:{id:'a',code:'KG1',name:'Kho 1'},destinationWarehouse:{id:'b',code:'KG2',name:'Kho 2'}}))
    .toEqual({id:'transfer',documentNo:'YC-1',status:'APPROVED',createdAt:'2026-11-17',sourceWarehouseName:'Kho 1',destinationWarehouseName:'Kho 2'});
});
