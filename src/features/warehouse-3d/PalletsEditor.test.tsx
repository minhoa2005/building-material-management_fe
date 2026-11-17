import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PalletsEditor } from './PalletsEditor';
import type { Slot } from './types';
const initial:Slot={id:'s',name:'A01',x:0,y:0,width:3,length:3,pallets:[]};
it('creates mixed layers, saves and edits the same pallet without resetting to the saved value',()=>{
  const saved=vi.fn();
  function Harness(){const [slot,setSlot]=useState(initial);return <PalletsEditor slot={slot} limit={0.5} editable onSave={next=>{saved(next);setSlot(next);return true;}}/>;}
  render(<Harness/>);
  fireEvent.click(screen.getByRole('button',{name:'Thêm lớp hàng'}));
  fireEvent.change(screen.getByLabelText('Mã sản phẩm · lớp 1, dòng 1'),{target:{value:'GACH-A'}});
  fireEvent.change(screen.getByLabelText('Mã lô · lớp 1, dòng 1'),{target:{value:'LOT-A'}});
  fireEvent.click(screen.getByRole('button',{name:'Thêm mã hàng vào lớp 1'}));
  fireEvent.change(screen.getByLabelText('Mã sản phẩm · lớp 1, dòng 2'),{target:{value:'GACH-B'}});
  fireEvent.change(screen.getByLabelText('Mã lô · lớp 1, dòng 2'),{target:{value:'LOT-B'}});
  fireEvent.change(screen.getByLabelText('Chiều cao phần hàng đo thực tế (m, không gồm đế)'),{target:{value:'0.8'}});
  fireEvent.click(screen.getByRole('button',{name:'Lưu pallet'}));
  expect(saved.mock.lastCall?.[0].pallets[0]).toMatchObject({measuredCargoHeight:0.8,layers:[{items:[{productCode:'GACH-A',lotCode:'LOT-A'},{productCode:'GACH-B',lotCode:'LOT-B'}]}]});
  fireEvent.change(screen.getByLabelText('Mã pallet'),{target:{value:'P-EDIT'}});
  expect(screen.getByLabelText('Mã pallet')).toHaveValue('P-EDIT');
  fireEvent.change(screen.getByLabelText('Chiều cao lớp 1 (m)'),{target:{value:'0.4'}});
  expect(screen.getByLabelText('Chiều cao phần hàng đo thực tế (m, không gồm đế)')).toHaveValue(null);
  fireEvent.click(screen.getByRole('button',{name:'Lưu pallet'}));
  expect(saved.mock.lastCall?.[0].pallets).toHaveLength(1);
  expect(saved.mock.lastCall?.[0].pallets[0].code).toBe('P-EDIT');
});
it('provides a read-only pallet viewer without save or delete actions',()=>{
  render(<PalletsEditor slot={initial} limit={4} editable={false} onSave={vi.fn()}/>);
  expect(screen.getByLabelText('Mã pallet')).toBeDisabled();
  expect(screen.queryByRole('button',{name:'Lưu pallet'})).not.toBeInTheDocument();
});
