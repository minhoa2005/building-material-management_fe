import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { QuantityProgressTable } from './QuantityProgressTable';

afterEach(cleanup);
it('shows supplier quantities per stage using the source carton snapshot', () => {
  render(<QuantityProgressTable resource="supplier-returns" document={{_id:'sr',documentNo:'SR',documentKind:'SUPPLIER_RETURN',workflowStatus:'PARTIAL',version:2,
    lines:[{_id:'line',productId:'p',productNameSnapshot:'Gạch A',qtyBase:'10',baseUnitSnapshot:'Viên',baseUnitsPerPackage:'4',lotCode:'LOT-A',
      progress:{requested:'10',agreed:'8',dispatched:'5',acknowledged:'0',remaining:'3'}}]}} />);
  expect(screen.getByRole('columnheader',{name:'Còn bàn giao'})).toBeInTheDocument();
  expect(screen.getByText('2 Thùng + 2 Viên')).toBeInTheDocument();
  expect(screen.getByText('3 Viên')).toBeInTheDocument();
});
