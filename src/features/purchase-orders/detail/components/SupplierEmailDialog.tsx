import { useState } from 'react';
import { Alert, Button, Dialog, message } from '@shared/ui';
import { usePreviewSupplierEmailQuery, useSendSupplierEmailMutation } from '../../api/purchaseOrdersApi';
import { commandErrorMessage } from './purchaseOrderCommandErrors';

export function SupplierEmailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [operationKey] = useState(() => crypto.randomUUID());
  const preview = usePreviewSupplierEmailQuery(id, { refetchOnMountOrArgChange: true });
  const [send, delivery] = useSendSupplierEmailMutation();
  const mail = preview.currentData?.data;
  const error = preview.error || delivery.error;
  async function submit() {
    if (!mail || delivery.isLoading) return;
    try {
      const result = await send({ id, operationKey, fingerprint: mail.fingerprint }).unwrap();
      message.success('Đã gửi đơn mua hàng đến ' + result.data.to);
      onClose();
    } catch { /* The dialog displays the API error and keeps the preview open. */ }
  }
  return <Dialog open title="Gửi email cho nhà cung cấp" width={760}
    onClose={() => { if (!delivery.isLoading) onClose(); }}
    footer={<div className="flex justify-end gap-2">
      <Button variant="outline" disabled={delivery.isLoading} onClick={onClose}>Đóng</Button>
      <Button type="primary" disabled={!mail || preview.isFetching || !!preview.error} loading={delivery.isLoading} onClick={() => void submit()}>Gửi email</Button>
    </div>}>
    <div className="space-y-3">
      {preview.isFetching && <p role="status">Đang tải bản xem trước…</p>}
      {error && <Alert type="error" showIcon message={commandErrorMessage(error)} />}
      {mail && <><div>Người nhận: <strong>{mail.to}</strong></div><div>Tiêu đề: <strong>{mail.subject}</strong></div>
        <iframe sandbox="" title="Nội dung email đơn mua hàng" srcDoc={mail.html} className="h-[48vh] w-full rounded-md border border-border-divider" />
      </>}
    </div>
  </Dialog>;
}
