/** Tải một object URL về máy dưới tên `filename`, rồi giải phóng URL. */
export function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
