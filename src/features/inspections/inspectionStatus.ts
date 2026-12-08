export type InspectionDisplayStatus = 'DRAFT' | 'RECEIVED' | 'REVERSED' | 'CANCELLED' | 'CONFIRMED';

export interface InspectionDisplayStatusMeta {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
}

/** Shared displayStatus map computed by BE (D21) for list, detail, and PO receiving history. */
export const INSPECTION_DISPLAY_STATUS_META: Record<InspectionDisplayStatus, InspectionDisplayStatusMeta> = {
  DRAFT: { label: 'Nháp', color: 'warning' },
  RECEIVED: { label: 'Đã nhập kho', color: 'success' },
  REVERSED: { label: 'Đã đảo', color: 'error' },
  CANCELLED: { label: 'Đã hủy', color: 'error' },
  CONFIRMED: { label: 'Đã chốt', color: 'success' },
};

export function getInspectionDisplayStatus(
  doc?: { displayStatus?: string | null; workflowStatus?: string | null } | null,
): InspectionDisplayStatusMeta {
  const key = doc?.displayStatus ?? doc?.workflowStatus ?? '';
  if (key in INSPECTION_DISPLAY_STATUS_META) {
    return INSPECTION_DISPLAY_STATUS_META[key as InspectionDisplayStatus];
  }
  return { label: '—', color: 'default' };
}
