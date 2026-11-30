import { triggerDownload } from '@shared/lib/download';

export async function downloadEvidenceFile(url: string, originalName?: string, mediaType?: string): Promise<void> {
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Không tải được tệp chứng cứ. Vui lòng thử lại.');

  const file = await response.blob();
  const type = mediaType || file.type;
  const extension = type === 'application/pdf' ? '.pdf' : type === 'image/png' ? '.png' : type === 'image/jpeg' ? '.jpg' : '';
  triggerDownload(URL.createObjectURL(file), originalName || `chung-cu${extension}`);
}
