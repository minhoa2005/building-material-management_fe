import { COLORS } from '../../config/colors';

/** Slot fill by link state: the same meaning on the 2D plan, in 3D and in the legend. */
export const SLOT_COLORS = {
  linked: COLORS.brand.ramp[300],
  unlinked: COLORS.status.warning.border,
} as const;
export const PALLET_COLORS = { normal: COLORS.brand.primary, over: COLORS.status.danger.text } as const;
