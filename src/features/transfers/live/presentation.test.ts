import {expect,it} from 'vitest';
import {presentTransfer} from './presentation';
const document=():Parameters<typeof presentTransfer>[0]=>({id:'tr',_id:'tr',documentNo:'YCĐC-1',workflowStatus:'OPEN',version:1,createdBy:'user',header:{sourceWarehouseId:'source-id',destinationWarehouseId:'dest-id'},items:[]});
it('labels inter-warehouse transfers with warehouse names and keeps IDs for actions',()=>{
 const value=document();value.sourceWarehouse={id:'source-id',code:'K-GACH-01',name:'Kho trung tâm'};value.destinationWarehouse={id:'dest-id',code:'K-GACH-02',name:'Kho số 2'};
 expect(presentTransfer(value)).toMatchObject({sourceWarehouseId:'source-id',destinationWarehouseId:'dest-id',sourceWarehouseName:'Kho trung tâm',destinationWarehouseName:'Kho số 2'});
});
it('does not use raw warehouse IDs as labels for missing catalogue rows',()=>{
 expect(presentTransfer(document())).toMatchObject({sourceWarehouseName:'Kho nguồn không còn trong danh mục',destinationWarehouseName:'Kho đích không còn trong danh mục'});
});
it('keeps the historical base unit separate from the entered request unit',()=>{
 const value=document();value.items=[{_id:'line',lineNo:1,productId:'p',productNameSnapshot:'Tile',enteredUnit:'Thùng',enteredQty:'2',baseUnitSnapshot:'Viên',baseUnitsPerUnit:'4',qtyBase:'8'}];
 expect(presentTransfer(value).lines[0]).toMatchObject({enteredUnit:'Thùng',enteredQty:'2',baseUnit:'Viên',qtyBase:'8'});
});
