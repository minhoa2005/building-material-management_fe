import { COLORS } from '../../config/colors';

/** Slot fill by link state: the same meaning on the 2D plan, in 3D and in the legend. */
export const SLOT_COLORS = {
  linked: COLORS.brand.ramp[300],
  unlinked: COLORS.status.warning.border,
} as const;
export const PALLET_COLORS = { normal: COLORS.brand.primary, over: COLORS.status.danger.text } as const;
/** Physical materials of the 3D rack: steel uprights, orange beams, wooden pallet and kraft cartons, as in a real warehouse. */
export const RACK_COLORS = {
  upright: '#2f5f86',
  beam: '#e07a2f',
  deck: '#8b98a6',
  rackFloor: '#c9d2dc',
  aisleLine: COLORS.status.warning.text,
  wood: '#d2a873',
  woodDark: '#9c6f3f',
  carton: '#c8955f',
  cartonAlt: '#b07d48',
  tape: '#ecd3a8',
} as const;
