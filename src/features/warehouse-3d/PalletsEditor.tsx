import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { PlusOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select } from '@shared/ui';
import { palletHeight } from './layout-geometry';
import type { Pallet, PalletLayer, Slot } from './types';

type Props = { slot: Slot; limit: number; editable: boolean; onSave: (slot: Slot) => boolean };
const fresh = (slot: Slot): Pallet => ({ id: crypto.randomUUID(), code: `P-${(slot.pallets?.length??0)+1}`,
  x: 0, y: 0, width: Math.min(1, slot.width), length: Math.min(1.2, slot.length), baseHeight: 0.15, stackHeight: 0, planned: true });

export function PalletsEditor({ slot, limit, editable, onSave }: Props) {
  const [selected, setSelected] = useState('new');
  const current = slot.pallets?.find(item => item.id === selected);
  return <section className="space-y-4">
    <h3>Pallet trong {slot.name}</h3>
    <p>Nội dung dưới đây là phương án thiết kế, chưa ghi nhận hàng tồn.</p>
    <label className="grid gap-2">Chọn pallet<Select aria-label="Chọn pallet" value={selected} onChange={setSelected}
      options={[{ value: 'new', label: 'Thêm pallet mới' }, ...(slot.pallets??[]).map(item => ({ value: item.id, label: item.code }))]} /></label>
    <PalletForm key={current ? JSON.stringify(current) : 'new'} initial={current??fresh(slot)} limit={limit} editable={editable}
      onSave={value => {
        const pallets = current ? (slot.pallets??[]).map(item => item.id === current.id ? value : item) : [...(slot.pallets??[]), value];
        if (onSave({ ...slot, pallets })) setSelected(value.id);
      }} onDelete={current ? () => {
        if (window.confirm(`Xóa pallet ${current.code} và các lớp hàng khỏi bản thiết kế?`) && onSave({ ...slot, pallets: slot.pallets?.filter(item => item.id !== current.id) })) setSelected('new');
      } : undefined} />
    {!!slot.pallets?.length && <ul>{slot.pallets.map(item => <li key={item.id}>
      {item.code}, {palletHeight(item).toFixed(3)} m / giới hạn {limit.toFixed(3)} m{palletHeight(item)>limit+1e-7?', Vượt giới hạn':''}
    </li>)}</ul>}
  </section>;
}

function PalletForm({ initial, limit, editable, onSave, onDelete }: {
  initial: Pallet; limit: number; editable: boolean; onSave: (value: Pallet) => void; onDelete?: () => void;
}) {
  const {name: packagingName} = usePackagingUnit();

  const [value, setValue] = useState(initial);
  const [resetMeasurement, setResetMeasurement] = useState(false);
  const layers = value.layers??[];
  const height = palletHeight(value);
  function changeLayers(next: PalletLayer[]) {
    if (value.measuredCargoHeight!==undefined || value.actualHeight!==undefined) setResetMeasurement(true);
    setValue({ ...value, layers: next, measuredCargoHeight: undefined, actualHeight: undefined });
  }
  function updateLayer(index: number, next: PalletLayer) { changeLayers(layers.map((layer, i) => i===index ? next : layer)); }
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); onSave({ ...value, code: value.code.trim() }); }}>
    <fieldset disabled={!editable} className="grid gap-4">
      <label className="grid gap-2">Mã pallet<Input required maxLength={120} value={value.code} onChange={event => setValue({ ...value, code: event.target.value })} /></label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{(['x','y','width','length','baseHeight'] as const).map(key => <label key={key} className="grid gap-2">
        {({x:'X trong ô (m)',y:'Y trong ô (m)',width:'Rộng pallet (m)',length:'Dài pallet (m)',baseHeight:'Cao đế pallet (m)'})[key]}
        <Input type="number" required min={key==='x'||key==='y'?0:0.01} max={key==='baseHeight'?100:1000} step="any"
          value={value[key]} onChange={event => setValue({ ...value, [key]: Number(event.target.value) })} />
      </label>)}</div>
      <h4>Lớp hàng từ dưới lên</h4>
      <p>Mỗi lớp khai báo chiều cao và các mã sản phẩm/lô riêng. Một {packagingName.toLocaleLowerCase('vi')} chỉ chứa một sản phẩm từ một lô.</p>
      {!layers.length && <label className="grid gap-2">Cao hàng dự kiến (m)<Input type="number" min={0} max={100} step="any" required
        value={value.stackHeight} onChange={event => setValue({ ...value, stackHeight: Number(event.target.value), actualHeight: undefined, measuredCargoHeight: undefined })} /></label>}
      {layers.map((layer,index) => <section key={layer.id} className="grid gap-4">
        <h4>Lớp {index+1}</h4>
        <label className="grid gap-2">Chiều cao lớp {index+1} (m)<Input type="number" required min={0.01} max={100} step="any" value={layer.height}
          onChange={event => updateLayer(index, { ...layer, height: Number(event.target.value) })} /></label>
        {layer.items.map((item,itemIndex) => <div key={item.id} className="grid gap-4">
          <label className="grid gap-2">Mã sản phẩm, lớp {index+1}, dòng {itemIndex+1}<Input required maxLength={120} value={item.productCode}
            onChange={event => updateLayer(index, { ...layer, items: layer.items.map(row => row.id===item.id ? { ...row, productCode: event.target.value } : row) })} /></label>
          <label className="grid gap-2">Mã lô, lớp {index+1}, dòng {itemIndex+1}<Input required maxLength={120} value={item.lotCode}
            onChange={event => updateLayer(index, { ...layer, items: layer.items.map(row => row.id===item.id ? { ...row, lotCode: event.target.value } : row) })} /></label>
          <label className="grid gap-2">Số {packagingName.toLocaleLowerCase('vi')}, lớp {index+1}, dòng {itemIndex+1}<Input type="number" required min={1} step={1} value={item.cartons}
            onChange={event => updateLayer(index, { ...layer, items: layer.items.map(row => row.id===item.id ? { ...row, cartons: Number(event.target.value) } : row) })} /></label>
          {editable && <Button variant="outline" leftIcon={<DeleteOutlined aria-hidden />} disabled={layer.items.length===1}
            onClick={() => updateLayer(index, { ...layer, items: layer.items.filter(row => row.id!==item.id) })}>Xóa dòng {itemIndex+1}</Button>}
        </div>)}
        {editable && <div className="flex flex-wrap gap-2"><Button variant="outline" leftIcon={<PlusOutlined aria-hidden />} disabled={layer.items.length>=100}
          onClick={() => updateLayer(index, { ...layer, items: [...layer.items, { id: crypto.randomUUID(), productCode:'', lotCode:'', cartons:1 }] })}>Thêm mã hàng vào lớp {index+1}</Button>
          <Button variant="outline" leftIcon={<DeleteOutlined aria-hidden />} onClick={() => changeLayers(layers.filter(row => row.id!==layer.id))}>Xóa lớp {index+1}</Button></div>}
      </section>)}
      {editable && <Button variant="outline" leftIcon={<PlusOutlined aria-hidden />} disabled={layers.length>=100} onClick={() => changeLayers([...layers,
        { id:crypto.randomUUID(), height:0.3, items:[{id:crypto.randomUUID(), productCode:'', lotCode:'', cartons:1}] }])}>Thêm lớp hàng</Button>}
      <label className="grid gap-2">Chiều cao phần hàng đo thực tế (m, không gồm đế)<Input type="number" min={0} max={100} step="any"
        value={value.measuredCargoHeight??''} onChange={event => setValue({ ...value, actualHeight:undefined,
          measuredCargoHeight:event.target.value===''?undefined:Number(event.target.value) })} /></label>
      {value.actualHeight!==undefined && <p>Số đo cũ gồm đế: {value.actualHeight} m. Nhập số đo phần hàng phía trên để thay thế.</p>}
      {resetMeasurement && <p role="status">Lớp hàng đã đổi; số đo cũ được bỏ để tính lại. Có thể nhập số đo mới.</p>}
    </fieldset>
    <p role="status">Tổng chiều cao gồm đế: <strong>{height.toFixed(3)} m</strong>, Giới hạn: {limit.toFixed(3)} m</p>
    {height>limit+1e-7 && <Alert type="warning" message={`Vượt ${(height-limit).toFixed(3)} m; vẫn có thể lưu thiết kế.`} />}
    {editable && <div className="flex flex-wrap gap-2"><Button htmlType="submit" className="w-full sm:w-auto" leftIcon={<SaveOutlined aria-hidden />}>Lưu pallet</Button>
      {onDelete && <Button variant="danger-outline" leftIcon={<DeleteOutlined aria-hidden />} onClick={onDelete}>Xóa pallet</Button>}</div>}
  </form>;
}
