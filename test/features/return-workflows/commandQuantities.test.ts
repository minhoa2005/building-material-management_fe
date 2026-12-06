import { expect, it } from 'vitest';
import { commandLimit } from '@features/return-workflows/commandQuantities';
import { quantityLabel } from '@features/return-workflows/WorkflowQuantity';
import type { Line, WorkflowDocument } from '@features/return-workflows/api';

const line: Line = {_id:'line',productId:'p',qtyBase:'10',baseUnitSnapshot:'Viên',baseUnitsPerPackage:'4',progress:{requested:'10',remaining:'3',inspected:'8',proposable:'2',handbackAvailable:'1'}};
const doc: WorkflowDocument={_id:'d',documentNo:'D',documentKind:'SUPPLIER_RETURN',workflowStatus:'PARTIAL',version:2};
it('uses remaining source and approval quantities for partial actions',()=>{
 expect(commandLimit('dispatch',line,doc)).toBe('3');
 expect(commandLimit('proposals',line,doc)).toBe('2');
 expect(commandLimit('handback',line,doc)).toBe('1');
 expect(commandLimit('execute',{...line,remainingQtyBase:'4'},doc)).toBe('4');
});
it('displays cartons from the original lot, or the base quantity when the carton size is missing',()=>{
 expect(quantityLabel('10',line)).toBe('2 Hộp + 2 Viên');
 expect(quantityLabel('10',{...line,enteredUnit:'Mét vuông',baseUnitsPerUnit:'2.5'})).toBe('2 Hộp + 2 Viên');
 expect(quantityLabel('10',{...line,baseUnitsPerPackage:undefined,enteredUnit:'Mét vuông',baseUnitsPerUnit:'2.5'})).toBe('10 Viên');
 expect(quantityLabel('10',{...line,baseUnitsPerPackage:undefined,lotSpec:{ piecesPerCarton:6 }})).toBe('1 Hộp + 4 Viên');
 expect(quantityLabel('10',{...line,baseUnitsPerPackage:undefined,packagingSnapshot:{ packageUnit:'BOX',baseUnitsPerPackage:'5' },lotSpec:{ piecesPerCarton:6 }})).toBe('2 Hộp');
 expect(quantityLabel('10',{...line,enteredUnit:'BOX',baseUnitsPerUnit:'4'})).toBe('2 Hộp + 2 Viên');
});
it('acknowledgement caps exclude superseded records and correction retains the original quantity',()=>{
 const acknowledged: WorkflowDocument={...doc,linkedDocuments:[{relationCode:'SUPPLIER_RETURN_DISPATCH',document:{...doc,acknowledgements:[{...doc,workflowStatus:'SUPERSEDED',items:[{...line,qtyBase:'10',details:{dispatchLineId:'line'}}]},{...doc,items:[{...line,qtyBase:'4',details:{dispatchLineId:'line'}}]}]}}]};
 expect(commandLimit('acknowledgement',line,acknowledged)).toBe('6');
 expect(commandLimit('acknowledgement',line,acknowledged,true)).toBe('10');
});
