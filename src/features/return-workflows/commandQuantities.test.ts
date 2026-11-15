import { expect, it } from 'vitest';
import { commandLimit } from './commandQuantities';
import { quantityLabel } from './WorkflowQuantity';
import type { Line, WorkflowDocument } from './api';

const line: Line = {_id:'line',productId:'p',qtyBase:'10',baseUnitSnapshot:'Viên',baseUnitsPerPackage:'4',progress:{requested:'10',remaining:'3',inspected:'8',proposable:'2',handbackAvailable:'1'}};
const doc: WorkflowDocument={_id:'d',documentNo:'D',documentKind:'SUPPLIER_RETURN',workflowStatus:'PARTIAL',version:2};
it('uses remaining source and approval quantities for partial actions',()=>{
 expect(commandLimit('dispatch','supplier-returns',line,doc)).toBe('3');
 expect(commandLimit('decision','customer-returns',line,doc)).toBe('8');
 expect(commandLimit('proposals','defects',line,doc)).toBe('2');
 expect(commandLimit('handback','customer-returns',line,doc)).toBe('1');
 expect(commandLimit('execute','defects',{...line,remainingQtyBase:'4'},doc)).toBe('4');
});
it('formats cartons and historical area without changing the base quantity',()=>{
 expect(quantityLabel('10',line)).toBe('2 Thùng + 2 Viên');
 expect(quantityLabel('10',{...line,enteredUnit:'Mét vuông',baseUnitsPerUnit:'2.5'})).toBe('2 Thùng + 2 Viên ≈ 4 m²');
 expect(quantityLabel('10',{...line,enteredUnit:'BOX',baseUnitsPerUnit:'4'})).toBe('2 Thùng + 2 Viên');
});
it('acknowledgement caps exclude superseded records and correction retains the original quantity',()=>{
 const acknowledged: WorkflowDocument={...doc,linkedDocuments:[{relationCode:'SUPPLIER_RETURN_DISPATCH',document:{...doc,acknowledgements:[{...doc,workflowStatus:'SUPERSEDED',items:[{...line,qtyBase:'10',details:{dispatchLineId:'line'}}]},{...doc,items:[{...line,qtyBase:'4',details:{dispatchLineId:'line'}}]}]}}]};
 expect(commandLimit('acknowledgement','supplier-returns',line,acknowledged)).toBe('6');
 expect(commandLimit('acknowledgement','supplier-returns',line,acknowledged,true)).toBe('10');
});
