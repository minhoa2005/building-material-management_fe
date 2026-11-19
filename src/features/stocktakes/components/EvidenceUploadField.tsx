import { useEffect, useRef, useState } from 'react';
import { DeleteOutlined, EyeOutlined, UploadOutlined } from '@ant-design/icons';
import { Button, Upload, message } from '@shared/ui';
import { useLazyStocktakeEvidenceUrlQuery, useUploadStocktakeEvidenceMutation, type UploadedEvidence } from '../api';

const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf'];
const EXTENSIONS = /\.(jpe?g|png|pdf)$/i;
const MAX_BYTES = 5 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
// Some pickers report an empty MIME type; the server verifies the real content either way.
const acceptable = (file: File) => ACCEPTED.includes(file.type) || (!file.type && EXTENSIONS.test(file.name));

/** A just-uploaded file plus a browser-local preview link, so it can be viewed before the form is submitted. */
type LocalEvidence = UploadedEvidence & { previewUrl: string };

const previewUrlOf = (file: File) => {
  const type = file.type || MIME_BY_EXTENSION[file.name.split('.').pop()?.toLowerCase() ?? ''] || '';
  return URL.createObjectURL(type === file.type ? file : new Blob([file], { type }));
};

type Props = { stocktakeId: string; label: string; value?: string[]; onChange?: (value: string[]) => void };

/**
 * Uploads evidence files to the stocktake and keeps their attachment ids as the form value.
 * Each file is stored immediately (status ATTACHED, owned by this stocktake and the current user),
 * which is what the count and execution commands verify. "Xem" opens the local copy of the chosen file,
 * so it works immediately without a server round trip or submitting the form. API errors are shown by the global middleware.
 */
export function EvidenceUploadField({ stocktakeId, label, value = [], onChange }: Props) {
  const [upload, uploading] = useUploadStocktakeEvidenceMutation();
  const [files, setFiles] = useState<LocalEvidence[]>([]);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach(url => URL.revokeObjectURL(url)), []);
  // Upload and removal are disabled while a file is uploading, so `value` cannot change underneath it.
  const shown = files.filter(file => value.includes(file.id));

  const beforeUpload = async (file: File) => {
    if (!acceptable(file)) message.error('Chọn ảnh PNG, JPEG hoặc tài liệu PDF.');
    else if (file.size > MAX_BYTES) message.error('Tệp vượt 5 MB. Hãy chọn tệp nhỏ hơn.');
    else {
      try {
        const stored = await upload({ id: stocktakeId, file }).unwrap();
        const previewUrl = previewUrlOf(file);
        previews.current.push(previewUrl);
        setFiles(current => [...current, { ...stored, previewUrl }]);
        onChange?.([...value, stored.id]);
      } catch { /* the global error middleware already reports the failure */ }
    }
    return Upload.LIST_IGNORE;
  };

  return <div className="space-y-2" role="group" aria-label={label}>
    <Upload accept={ACCEPTED.join(',')} showUploadList={false} disabled={uploading.isLoading} beforeUpload={beforeUpload}>
      <Button type="default" icon={<UploadOutlined/>} loading={uploading.isLoading}>Tải ảnh/PDF bằng chứng</Button>
    </Upload>
    <p className="text-sm leading-normal text-text-secondary">PNG, JPEG hoặc PDF · tối đa 5 MB mỗi tệp.</p>
    {shown.length > 0 && <ul className="space-y-1" aria-label={`${label} đã tải`}>
      {shown.map(file => <li key={file.id} className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 break-words">{file.originalName}</span>
        <Button variant="link" size="sm" icon={<EyeOutlined/>} aria-label={`Xem ${file.originalName}`}
          onClick={() => window.open(file.previewUrl, '_blank', 'noopener,noreferrer')}>Xem</Button>
        <Button variant="ghost" size="sm" icon={<DeleteOutlined/>} disabled={uploading.isLoading} aria-label={`Bỏ ${file.originalName}`}
          onClick={() => onChange?.(value.filter(id => id !== file.id))}>Bỏ</Button>
      </li>)}
    </ul>}
  </div>;
}

type ViewProps = { stocktakeId: string; evidenceId: string; name: string };

/** Opens a short-lived download link for evidence owned by the stocktake or one of its plans. */
export function EvidenceViewButton({ stocktakeId, evidenceId, name }: ViewProps) {
  const [getUrl, state] = useLazyStocktakeEvidenceUrlQuery();
  return <Button variant="link" size="sm" icon={<EyeOutlined/>} loading={state.isFetching} aria-label={`Xem ${name}`}
    onClick={async () => {
      try {
        const result = await getUrl({ id: stocktakeId, evidenceId }, false).unwrap();
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } catch { /* reported by the global error middleware */ }
    }}>Xem</Button>;
}

export const evidenceRules = [{
  validator: (_: unknown, ids?: string[]) => (ids?.length ? Promise.resolve() : Promise.reject(new Error('Cần tải lên ít nhất một tệp bằng chứng'))),
}];
