import type { MeasuredLoad } from '../components/MeasuredLoadFields';

export type Stacking = { cartonsPerLayer:number; maxLayers:number; lengthMm:string; widthMm:string; baseHeightMm:string; layerHeightMm:string };
export type SlotDimensions = { rack?: { heightMm:string; liftMm:string }; usableWidthMm?:string; usableLengthMm?:string; rackSetupPending?:boolean; rackOccupied?:boolean };
export function fitsSlot(slot:SlotDimensions, qty:number, perCarton:number, spec?:Stacking, measured?:MeasuredLoad, allowSizeWarning = false) {
  if (slot.rackSetupPending || slot.rackOccupied) return false;
  if (!slot.rack || qty<=0) return true;
  const layers = spec ? Math.ceil(qty / perCarton / spec.cartonsPerLayer) : 0;
  if (spec && layers>spec.maxLayers) return false;
  if (allowSizeWarning) return true;
  const size = measured ?? (spec && { lengthMm:spec.lengthMm, widthMm:spec.widthMm, heightMm:Number(spec.baseHeightMm)+layers*Number(spec.layerHeightMm) });
  if (!size) return true; // The worker can enter a measured load at confirmation.
  const width=Number(slot.usableWidthMm), length=Number(slot.usableLengthMm);
  const w=Number(size.widthMm), l=Number(size.lengthMm);
  return ((w<=width && l<=length)||(w<=length && l<=width)) &&
    Number(size.heightMm)+Number(slot.rack.liftMm)<=Number(slot.rack.heightMm);
}

export async function acknowledgeRackFit(cause: unknown): Promise<string> {
  const warning = (cause as {data?: {code?: string; message?: string; details?: {token?: string}}}).data;
  if (warning?.code !== 'RACK_FIT_WARNING' || !warning.details?.token) throw cause;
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
