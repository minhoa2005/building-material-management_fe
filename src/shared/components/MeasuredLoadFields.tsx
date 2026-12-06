export type MeasuredLoad = { lengthMm:string; widthMm:string; heightMm:string };
export function MeasuredLoadFields({value,onChange,disabled}:{value?:MeasuredLoad;onChange:(v?:MeasuredLoad)=>void;disabled?:boolean}) {
  return <details><summary>Kích thước thực đo gồm đế</summary><fieldset disabled={disabled} className="grid gap-2 sm:grid-cols-3">
    {([['lengthMm','Dài'],['widthMm','Rộng'],['heightMm','Cao']] as const).map(([key,label])=>
      <label key={key}>{label} (mm)<input type="number" min="0.001" step="0.001" value={value?.[key]??''}
        onChange={e=>{const next={lengthMm:'',widthMm:'',heightMm:'',...value,[key]:e.target.value};
          onChange(Object.values(next).some(Boolean)?next:undefined);}}/></label>)}
  </fieldset></details>;
}
