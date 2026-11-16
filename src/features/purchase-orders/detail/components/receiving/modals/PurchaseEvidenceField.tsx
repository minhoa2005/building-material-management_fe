import { useId, useState } from 'react';
import { PaperClipOutlined, UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Select, Upload } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks';
import {
  useAttachPurchaseEvidenceMutation,
  usePurchaseEvidenceQuery,
  useUploadPurchaseEvidenceMutation,
} from '../../../../api/receivingApi';

interface Props {
  documentId: string;
  version: number;
  value?: string;
  canAttach: boolean;
  disabled: boolean;
  onChange: (id?: string) => void;
  onAttached: (id: string, version: number) => void;
  onBusy: (busy: boolean) => void;
}

export function PurchaseEvidenceField({ documentId, version, value, canAttach, disabled, onChange, onAttached, onBusy }: Props) {
  const labelId = useId();
  const [file, setFile] = useState<File>();
  const [uploadedId, setUploadedId] = useState<string>();
  const [error, setError] = useState('');
  const evidence = usePurchaseEvidenceQuery(documentId);
  const [upload, uploadState] = useUploadPurchaseEvidenceMutation();
  const [attach, attachState] = useAttachPurchaseEvidenceMutation();
  const retry = useRetryableCommand();
  const busy = uploadState.isLoading || attachState.isLoading;

  const attachFile = async () => {
    if (!canAttach || disabled || busy || (!file && !uploadedId)) return;
    onBusy(true);
    setError('');
    try {
      let attachmentId = uploadedId;
      if (!attachmentId && file) {
        if (file.size > 5 * 1024 * 1024) throw new Error('Tệp đính kèm phải từ 5 MB trở xuống.');
        attachmentId = (await upload({ id: documentId, file }).unwrap()).data.attachmentId;
        setUploadedId(attachmentId);
      }
      if (!attachmentId) return;
      await retry.run('attach', { id: documentId, attachmentId, expectedVersion: version, operationKey: crypto.randomUUID() }, async request => {
        const response = await attach(request).unwrap();
        onAttached(request.attachmentId, response.data.version);
      });
      setFile(undefined);
      setUploadedId(undefined);
    } catch (cause) {
      const message = (cause as { data?: { message?: string } }).data?.message;
      setError(message ?? (cause instanceof Error ? cause.message : 'Không thể xác nhận đã gắn tệp. Kiểm tra và thử lại.'));
    } finally {
      onBusy(false);
    }
  };

  const options = evidence.currentData?.data.items.map(item => ({ value: item.id, label: item.originalName })) ?? [];
  return <div className="space-y-2">
    <label htmlFor={labelId} className="block text-sm font-medium">Tệp đính kèm</label>
    <Select id={labelId} allowClear value={value} onChange={onChange} options={options}
      loading={evidence.isFetching} disabled={disabled || busy || retry.uncertain}
      placeholder="Chọn tệp đính kèm" className="w-full" />
    {canAttach && <div className="flex flex-wrap items-center gap-2">
      {/* Only picks the file; the attach button uploads and attaches it. */}
      <Upload accept="image/jpeg,image/png,application/pdf" showUploadList={false} maxCount={1}
        disabled={disabled || busy || retry.uncertain}
        beforeUpload={picked => { setFile(picked); setUploadedId(undefined); setError(''); return false; }}>
        <Button size="small" htmlType="button" variant="outline" leftIcon={<PaperClipOutlined aria-hidden />}
          aria-label="Chọn tệp đính kèm mới" disabled={disabled || busy || retry.uncertain}>Chọn tệp</Button>
      </Upload>
      <span className="text-sm text-text-secondary break-all">{file ? file.name : 'Chưa chọn tệp'}</span>
      <Button size="small" htmlType="button" leftIcon={<UploadOutlined aria-hidden />} loading={busy} disabled={disabled || (!file && !uploadedId)}
        onClick={() => void attachFile()}>{retry.uncertain ? 'Thử lại' : 'Đính kèm'}</Button>
    </div>}
    {evidence.isError && <Alert type="error" showIcon message="Không thể tải danh sách tệp đính kèm." />}
    {error && <Alert type="error" showIcon message={error} />}
  </div>;
}
