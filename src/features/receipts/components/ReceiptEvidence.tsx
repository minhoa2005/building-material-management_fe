import { PaperClipOutlined } from '@ant-design/icons';
import { Button, Upload, message } from '@shared/ui';
import { commandError } from '@shared/lib/commandReceipt';
import { useUploadReceiptEvidenceMutation } from '../api/receiptsApi';

export function ReceiptEvidence({ id, disabled, onUploaded, onBusy }: { id: string; disabled?: boolean; onUploaded?: (id: string, ownerRevision?: number) => void; onBusy?: (busy: boolean) => void }) {
  const [upload, { isLoading }] = useUploadReceiptEvidenceMutation();
  return <Upload accept="image/png,image/jpeg,application/pdf" showUploadList={false} disabled={disabled || isLoading}
    beforeUpload={async file => {
      if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        message.error('Chọn ảnh PNG, JPEG hoặc PDF tối đa 5 MB.');
        return false;
      }
      onBusy?.(true);
      try {
        const { data } = await upload({ id, file }).unwrap();
        onUploaded?.(data._id, data.ownerRevision);
        message.success(`Đã đính kèm ${file.name}`);
      } catch (error) {
        message.error(commandError(error, 'Không tải được tệp đính kèm'));
      } finally {
        onBusy?.(false);
      }
      return false;
    }}>
    <Button leftIcon={<PaperClipOutlined />} loading={isLoading} disabled={disabled}>Đính kèm</Button>
  </Upload>;
}
