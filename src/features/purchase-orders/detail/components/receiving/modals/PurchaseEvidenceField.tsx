import { useId, useState } from 'react';
import { PaperClipOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Select, Upload } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks';
import {
  useAttachPurchaseEvidenceMutation,
  usePurchaseEvidenceQuery,
  useUploadPurchaseEvidenceMutation,
} from '../../../../api/receivingApi';

export const MAX_EVIDENCE_FILES = 5;

interface Props {
  documentId: string;
  version: number;
  value: string[];
  label?: string;
  maxFiles?: number;
  canAttach: boolean;
  disabled: boolean;
  onChange: (ids: string[]) => void;
  onAttached: (id: string, version: number) => void;
  onBusy: (busy: boolean) => void;
}

export function PurchaseEvidenceField({
  documentId,
  version,
  value,
  label = 'Tệp đính kèm',
  maxFiles = MAX_EVIDENCE_FILES,
  canAttach,
  disabled,
  onChange,
  onAttached,
  onBusy,
}: Props) {
  const labelId = useId();
  const [pickingName, setPickingName] = useState('');
  const [uploadedId, setUploadedId] = useState<string>();
  const [localLabels, setLocalLabels] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const evidence = usePurchaseEvidenceQuery(documentId);
  const [upload, uploadState] = useUploadPurchaseEvidenceMutation();
  const [attach, attachState] = useAttachPurchaseEvidenceMutation();
  const retry = useRetryableCommand();
  const busy = uploadState.isLoading || attachState.isLoading;

  const limitReached = value.length >= maxFiles;

  const attachFile = async (picked?: File) => {
    const targetFile = picked;
    if (!canAttach || disabled || busy || (!targetFile && !uploadedId) || (!retry.uncertain && limitReached)) return;
    if (picked) {
      setUploadedId(undefined);
      setPickingName(picked.name);
    }
    onBusy(true);
    setError('');
    try {
      let attachmentId = picked ? undefined : uploadedId;
      let fileName = picked?.name ?? pickingName;
      if (!attachmentId && targetFile) {
        if (targetFile.size > 5 * 1024 * 1024) throw new Error('Tệp đính kèm phải từ 5 MB trở xuống.');
        attachmentId = (await upload({ id: documentId, file: targetFile }).unwrap()).data.attachmentId;
        setUploadedId(attachmentId);
        fileName = targetFile.name;
      }
      if (!attachmentId) return;
      if (fileName) {
        setLocalLabels(prev => ({ ...prev, [attachmentId]: fileName }));
      }
      await retry.run('attach', { id: documentId, attachmentId, expectedVersion: version, operationKey: crypto.randomUUID() }, async request => {
        const response = await attach(request).unwrap();
        onAttached(request.attachmentId, response.data.version);
      });
      setPickingName('');
      setUploadedId(undefined);
    } catch (cause) {
      const message = (cause as { data?: { message?: string } }).data?.message;
      setError(message ?? (cause instanceof Error ? cause.message : 'Không thể xác nhận đã gắn tệp. Kiểm tra và thử lại.'));
    } finally {
      onBusy(false);
    }
  };

  const remoteItems = evidence.currentData?.data.items ?? [];
  const optionMap = new Map(remoteItems.map(item => [item.id, item.originalName]));
  for (const id of value) {
    if (!optionMap.has(id) && localLabels[id]) {
      optionMap.set(id, localLabels[id]);
    }
  }
  const options = [...optionMap.entries()].map(([id, originalName]) => ({ value: id, label: originalName }));
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={labelId} className="block text-(length:--font-size-sm) font-medium text-text-main">{label}</label>
      <span className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
        {value.length}/{maxFiles} tệp
      </span>
    </div>
    <Select<string[]>
      id={labelId}
      mode="multiple"
      maxCount={maxFiles}
      allowClear
      value={value}
      onChange={ids => onChange((ids ?? []).slice(0, maxFiles))}
      options={options}
      loading={evidence.isFetching}
      disabled={disabled || busy || retry.uncertain}
      placeholder={`Chọn tối đa ${maxFiles} tệp đính kèm`}
      className="w-full"
    />
    {canAttach && <div className="flex flex-wrap items-center gap-2">
      <Upload accept="image/jpeg,image/png,application/pdf" showUploadList={false} maxCount={1}
        disabled={disabled || busy || retry.uncertain || limitReached}
        beforeUpload={picked => { void attachFile(picked); return false; }}>
        <Button size="small" htmlType="button" variant="outline" loading={busy} leftIcon={<PaperClipOutlined aria-hidden />}
          aria-label="Chọn tệp đính kèm mới" disabled={disabled || busy || retry.uncertain || limitReached}>
          Chọn tệp
        </Button>
      </Upload>
      <span className="text-(length:--font-size-sm) text-text-secondary break-all">
        {busy && pickingName
          ? `Đang đính kèm ${pickingName}...`
          : limitReached
            ? `Đã chọn tối đa ${maxFiles} tệp`
            : `JPEG, PNG hoặc PDF tối đa 5 MB (tối đa ${maxFiles} tệp)`}
      </span>
    </div>}
    {evidence.isError && <Alert type="error" showIcon message="Không thể tải danh sách tệp đính kèm." />}
    {error && (
      <Alert
        type={retry.uncertain ? 'warning' : 'error'}
        showIcon
        message={error}
        action={
          retry.uncertain ? (
            <Button size="small" htmlType="button" icon={<ReloadOutlined />} loading={busy} onClick={() => void attachFile()}>
              Thử lại
            </Button>
          ) : undefined
        }
      />
    )}
  </div>;
}
