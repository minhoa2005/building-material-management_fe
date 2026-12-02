import { useState } from 'react';
import { FieldError } from '@shared/components/FieldError';
import { PURCHASE_EVIDENCE_TYPES, receiptEvidenceFileError } from '@features/receiving/components/PurchaseEvidenceField';
import { PaperClipOutlined } from '@ant-design/icons';
import { Button, Upload, message } from '@shared/ui';
import { useUploadReceiptEvidenceMutation } from '../api/receiptsApi';

export function ReceiptEvidence({ id, disabled, onUploaded, onBusy, requiredError }: { id: string; disabled?: boolean; requiredError?: string; onUploaded?: (id: string, ownerRevision?: number) => void; onBusy?: (busy: boolean) => void }) {
  const [fileError, setFileError] = useState<string>();
  const [upload, { isLoading }] = useUploadReceiptEvidenceMutation();
  return <FieldError error={fileError || requiredError}>{(aria) => <Upload accept={PURCHASE_EVIDENCE_TYPES.join(",")} showUploadList={false} disabled={disabled || isLoading}
    beforeUpload={async file => {
      const failure = receiptEvidenceFileError(file);
      setFileError(failure);
      if (failure) return false;
      onBusy?.(true);
      try {
        const { data } = await upload({ id, file }).unwrap();
        if (!data?._id) throw new Error("Chưa nhận được mã tệp tải lên.");
        onUploaded?.(data._id, data.ownerRevision);
        message.success(`Đã đính kèm ${file.name}`);
      } catch (error) {
        if (error instanceof Error) message.error(error.message);
      } finally {
        onBusy?.(false);
      }
      return false;
    }}>
    <Button {...aria} leftIcon={<PaperClipOutlined />} loading={isLoading} disabled={disabled}>Đính kèm</Button>
  </Upload>}</FieldError>;
}
