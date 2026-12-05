import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';

const labels = { cartonsPerLayer:'Số hộp mỗi lớp', maxLayers:'Số lớp tối đa', lengthMm:'Dài cả khối (mm)',
  widthMm:'Rộng cả khối (mm)', baseHeightMm:'Cao đế (mm)', layerHeightMm:'Cao mỗi lớp (mm)' };
type Field = keyof typeof labels;
export function useStackingFields(defaults?:import('@shared/lib/rackFit').Stacking) {
  const {name: packagingName} = usePackagingUnit();

  const [values,setValues] = useState<Partial<Record<Field,string>>>(()=>Object.fromEntries(Object.entries(defaults??{}).map(([key,value])=>[key,String(value)])));
  const keys = Object.keys(labels) as Field[];
  const read = () => {
    if (!Object.values(values).some(Boolean)) return undefined;
    if (keys.some(key => !(Number(values[key]) > 0))) throw new Error('Nhập đầy đủ quy cách xếp hoặc để trống toàn bộ.');
    return { cartonsPerLayer:Number(values.cartonsPerLayer), maxLayers:Number(values.maxLayers),
      lengthMm:values.lengthMm!, widthMm:values.widthMm!, baseHeightMm:values.baseHeightMm!, layerHeightMm:values.layerHeightMm! };
  };
  return { read, fields: <fieldset className="grid gap-4 sm:grid-cols-3"><legend>Quy cách xếp theo lô</legend>
    {keys.map(key=><label key={key}>{key==='cartonsPerLayer' ? `Số ${packagingName.toLocaleLowerCase('vi')} mỗi lớp` : labels[key]}<input type="number" min="0" step={key==='maxLayers'||key==='cartonsPerLayer'?'1':'0.001'}
      value={values[key]??''} onChange={e=>setValues({...values,[key]:e.target.value})}/></label>)}
    {Number(values.maxLayers)>0 && Number(values.cartonsPerLayer)>0 && <output>{Number(values.maxLayers)*Number(values.cartonsPerLayer)} {packagingName.toLocaleLowerCase('vi')} / pallet đầy</output>}
  </fieldset> };
}
