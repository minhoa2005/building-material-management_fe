/** Historical documents can still carry the previous packaging unit code. */
export function packagingLabel(value?: string | null) {
  return !value || value.trim().toLocaleLowerCase('vi') === 'thùng' ? 'Hộp' : value;
}
