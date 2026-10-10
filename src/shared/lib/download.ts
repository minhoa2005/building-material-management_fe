/** Tải một object URL về máy dưới tên `filename`, rồi giải phóng URL. */
export function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatCsv(rows: readonly (readonly (string | number)[])[]): string {
  return '\uFEFF' + rows.map((row) => row.map((value) => {
    const text = typeof value === 'string' && /^[\s]*[=+@-]/.test(value) ? `'${value}` : String(value);
    return `"${text.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}

export function downloadCsv(rows: readonly (readonly (string | number)[])[], filename: string): void {
  const blob = new Blob([formatCsv(rows)], { type: 'text/csv;charset=utf-8' });
  triggerDownload(URL.createObjectURL(blob), filename);
}
