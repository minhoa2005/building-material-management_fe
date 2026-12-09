/** 09/12/2026 (Phase 5D): kg string for the API, or null for an empty field; refuses zero, negatives and more than 3 decimals. */
export function maxLoadKgValue(text:string):string|null {
  const value=text.trim().replace(',','.');
  if(!value)return null;
  if(!/^\d{1,14}(\.\d{1,3})?$/.test(value)||Number(value)<=0)throw new Error('Tải trọng tối đa phải là số kg lớn hơn 0, tối đa 3 chữ số thập phân.');
  return value;
}
