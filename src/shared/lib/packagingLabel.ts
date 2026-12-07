/** Historical documents can still carry the previous packaging unit code. */
export function packagingLabel(value?: string | null) {
  return !value || ['box', 'thung', 'thùng', 'hop', 'hộp'].includes(value.trim().toLocaleLowerCase('vi')) ? 'Hộp' : value;
}
