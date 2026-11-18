import { useState } from 'react';
import { DeleteOutlined, EyeOutlined, UploadOutlined } from '@ant-design/icons';
import { Button, Upload, message } from '@shared/ui';
import { useLazyStocktakeEvidenceUrlQuery, useUploadStocktakeEvidenceMutation, type UploadedEvidence } from '../api';

const ACCEPTED = ['image/jpeg', 'image/png', 'application/pdf'];
const EXTENSIONS = /\.(jpe?g|png|pdf)$/i;
const MAX_BYTES = 5 * 1024 * 1024;
// Some pickers report an empty MIME type; the server verifies the real content either way.
const acceptable = (file: File) => ACCEPTED.includes(file.type) || (!file.type && EXTENSIONS.test(file.name));

type Props = { stocktakeId: string; label: string; value?: string[]; onChange?: (value: string[]) => void };

/**
 * Uploads evidence files to the stocktake and keeps their attachment ids as the form value.
 * Each file is stored immediately (status ATTACHED, owned by this stocktake and the current user),
 * which is what the count and execution commands verify. API errors are shown by the global middleware.
 */
export function EvidenceUploadField({ stocktakeId, label, value = [], onChange }: Props) {
  const [upload, uploading] = useUploadStocktakeEvidenceMutation();
  const [files, setFiles] = useState<UploadedEvidence[]>([]);
  // Upload and removal are disabled while a file is uploading, so `value` cannot change underneath it.
  const shown = files.filter(file => value.includes(file.id));

  const beforeUpload = async (file: File) => {
    if (!acceptable(file)) message.error('Chọn ảnh PNG, JPEG hoặc tài liệu PDF.');
    else if (file.size > MAX_BYTES) message.error('Tệp vượt 5 MB. Hãy chọn tệp nhỏ hơn.');
    else {
      try {
        const stored = await upload({ id: stocktakeId, file }).unwrap();
        setFiles(current => [...current, stored]);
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
        <EvidenceViewButton stocktakeId={stocktakeId} evidenceId={file.id} name={file.originalName}/>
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
