import Decimal from 'decimal.js';
import type { PutawayFit } from '@shared/lib/rackFit';
import type { Location } from '../warehouse-stock/api';

const Exact = Decimal.clone({ precision: 80 });
const m3 = (mm3: Decimal) => mm3.div(1e9).toNumber().toLocaleString('vi-VN', { maximumFractionDigits: 6 });

/**
 * 09/12/2026 (phase 5A): a 3D move may end in an empty or an occupied STORAGE location. Only the source itself,
 * an inactive location or one without a rack slot is refused here; stocktake locks, quality and ownership are
 * checked again from the server snapshot and by the move confirmation.
 */
export function destinationProblem(source: Location, slot: Location | undefined): string | undefined {
  if (!slot || !slot.rack || slot.locationType !== 'STORAGE') return 'Hãy chọn một ô lưu trữ trên kệ.';
  if (!slot.isActive) return 'Ô này đang ngưng hoạt động.';
  if (slot.id === source.id) return 'Ô đích phải khác ô nguồn.';
  return undefined;
}

/** Free volume of a location from the server figures (capacity minus every balance already there). */
export function freeVolume(location: Location): Decimal | undefined {
  const capacity = location.contents?.capacityVolumeMm3 ?? location.capacityVolumeMm3;
  if (capacity == null || location.contents?.capacityUnknown) return undefined;
  return Exact.max(0, new Exact(capacity).minus(location.contents?.occupiedVolumeMm3 ?? 0));
}

/**
 * Volume check for moving the whole source location (every product and lot) into the destination.
 * No formula of its own: the server already gave the occupied volume of both locations and the destination
 * capacity, and the confirmation reports excess = destination occupied + moved volume - capacity, the same
 * figure, so the one-click override of a RACK_FIT_WARNING keeps working.
 */
export function moveVolumeFit(source: Location, destination: Location): PutawayFit | undefined {
  const moved = source.contents?.occupiedVolumeMm3;
  const capacity = destination.contents?.capacityVolumeMm3 ?? destination.capacityVolumeMm3;
  if (moved == null || source.contents?.capacityUnknown || capacity == null || destination.contents?.capacityUnknown)
    return { kind: 'base', locationId: destination.id, code: destination.code, text: 'Thiếu kích thước sản phẩm hoặc ô để tính sức chứa.' };
  const after = new Exact(destination.contents?.occupiedVolumeMm3 ?? 0).plus(moved);
  const excess = after.minus(capacity);
  if (excess.lte(0)) return undefined;
  return { kind: 'lift', locationId: destination.id, code: destination.code, excessVolumeMm3: excess.toFixed(),
    text: `Hàng chuyển chiếm ${m3(new Exact(moved))} m³, ô đích còn trống ${m3(Exact.max(0, new Exact(capacity).minus(destination.contents?.occupiedVolumeMm3 ?? 0)))} m³. Vượt ${m3(excess)} m³.` };
}

export const formatVolume = (mm3?: string | Decimal) => mm3 == null ? '—' : `${m3(new Exact(mm3))} m³`;
