import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { QuantityProgressTable } from '@features/return-workflows/QuantityProgressTable';

afterEach(cleanup);
it('shows received and still receivable quantities separately for a partial customer return', () => {
  render(<QuantityProgressTable resource="customer-returns" document={{_id:'cr',documentNo:'CR',documentKind:'CUSTOMER_RETURN',workflowStatus:'PARTIAL',version:2,
    lines:[{_id:'line',productId:'p',productNameSnapshot:'Gạch A',qtyBase:'3',baseUnitSnapshot:'Viên',
      progress:{requested:'3',inspected:'3',accepted:'3',received:'2',remaining:'1'}}]}} />);
  const headers = screen.getAllByRole('columnheader');
  const cells = screen.getAllByRole('cell');
  expect(cells[headers.indexOf(screen.getByRole('columnheader',{name:'Đã nhập'}))]).toHaveTextContent('2 Viên');
  expect(cells[headers.indexOf(screen.getByRole('columnheader',{name:'Còn được nhập'}))]).toHaveTextContent('1 Viên');
});

it('shows supplier quantities per stage using the source carton snapshot', () => {
  render(<QuantityProgressTable resource="supplier-returns" document={{_id:'sr',documentNo:'SR',documentKind:'SUPPLIER_RETURN',workflowStatus:'PARTIAL',version:2,
    lines:[{_id:'line',productId:'p',productNameSnapshot:'Gạch A',qtyBase:'10',baseUnitSnapshot:'Viên',baseUnitsPerPackage:'4',lotCode:'LOT-A',
      progress:{requested:'10',agreed:'8',dispatched:'5',acknowledged:'0',remaining:'3'}}]}} />);
  expect(screen.getByRole('columnheader',{name:'Còn bàn giao'})).toBeInTheDocument();
  expect(screen.getByText('2 Thùng + 2 Viên')).toBeInTheDocument();
  expect(screen.getByText('3 Viên')).toBeInTheDocument();
});
