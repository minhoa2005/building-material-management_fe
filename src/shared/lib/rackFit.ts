import type { MeasuredLoad } from '../components/MeasuredLoadFields';

export type Stacking = { cartonsPerLayer:number; maxLayers:number; lengthMm:string; widthMm:string; baseHeightMm:string; layerHeightMm:string };
export type SlotDimensions = { rack?: { heightMm:string; liftMm:string }; usableWidthMm?:string; usableLengthMm?:string; rackSetupPending?:boolean; rackOccupied?:boolean };
function loadSize(qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  if (measured) return measured;
  if (!spec || !(perCarton > 0)) return undefined;
  const layers = Math.ceil(qty / perCarton / spec.cartonsPerLayer);
  return {lengthMm:spec.lengthMm, widthMm:spec.widthMm, heightMm:Number(spec.baseHeightMm)+layers*Number(spec.layerHeightMm)};
}

export function slotSizeWarning(slot:SlotDimensions & {code:string}, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  const size = loadSize(qty, perCarton, spec, measured);
  if (!slot.rack || !size || !(qty > 0)) return '';
  const available = Number(slot.rack.heightMm) - Number(slot.rack.liftMm);
  const deficit = Number((Number(size.heightMm) - available).toFixed(3));
  if (deficit > 0) return `Ô ${slot.code} thiếu ${deficit} mm khoảng nâng. Pallet cao ${size.heightMm} mm, ô còn ${available} mm sau khi trừ ${slot.rack.liftMm} mm cho xe nâng.`;
  const w=Number(size.widthMm), l=Number(size.lengthMm), width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  return ((w<=width && l<=length)||(w<=length && l<=width)) ? '' : `Đáy pallet ${l} × ${w} mm vượt kích thước ô ${slot.code} (${length} × ${width} mm).`;
}

export function putawayFitWarning(slot:(SlotDimensions & {code:string}) | undefined, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad) {
  if (!slot?.rack) return;
  const text = slotSizeWarning(slot, qty, perCarton, spec, measured);
  const size = loadSize(qty, perCarton, spec, measured);
  if (!text || !size) return;
  const available = Number(slot.rack.heightMm) - Number(slot.rack.liftMm);
  const reviewed = `Ô ${slot.code}: pallet ${size.lengthMm} × ${size.widthMm} × ${size.heightMm} mm; ô ${Number(slot.usableLengthMm)} × ${Number(slot.usableWidthMm)} mm, cao khả dụng ${available} mm sau khi trừ khoảng nâng.`;
  return { text, reviewed };
}

export function fitsSlot(slot:SlotDimensions, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad, allowSizeWarning = false) {
  if (slot.rackSetupPending || slot.rackOccupied) return false;
  if (!slot.rack || qty<=0) return true;
  const layers = spec ? Math.ceil(qty / perCarton / spec.cartonsPerLayer) : 0;
  if (spec && layers>spec.maxLayers) return false;
  if (allowSizeWarning) return true;
  const size = loadSize(qty, perCarton, spec, measured);
  if (!size) return true; // The worker can enter a measured load at confirmation.
  const width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  const w=Number(size.widthMm), l=Number(size.lengthMm);
  return ((w<=width && l<=length)||(w<=length && l<=width)) &&
    Number(size.heightMm)+Number(slot.rack.liftMm)<=Number(slot.rack.heightMm);
}

export async function acknowledgeRackFit(cause: unknown, reviewedWarning?: string): Promise<string> {
  const warning = (cause as {data?: {code?: string; message?: string; details?: {token?: string}}}).data;
  if (warning?.code !== 'RACK_FIT_WARNING' || !warning.details?.token) throw cause;
  if (reviewedWarning && reviewedWarning === warning.message) return warning.details.token;
  const { Modal } = await import('../ui/Modal');
  const accepted = await new Promise<boolean>(resolve => Modal.confirm({
    title: 'Pallet có thể không vừa ô đích',
    content: warning.message,
    cancelText: 'Quay lại kiểm tra',
    okText: 'Đã kiểm tra, vẫn xếp hàng',
    focusable: {autoFocusButton: 'cancel'},
    transitionName: '',
    maskTransitionName: '',
    onOk: () => resolve(true),
    onCancel: () => resolve(false),
  }));
  if (!accepted) throw cause;
  return warning.details.token;
}
