import { useState } from 'react';
import { DeleteOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Dialog, Tooltip } from '@shared/ui';
import { useDeleteNativeLocationMutation, type LocationDetail } from './api';
import { errorText } from './common';

/** The server sends a one-line Vietnamese reason in details.note next to the message (29/11/2026). */
const refusalNote = (cause: unknown) => (cause as { data?: { details?: { note?: unknown } } })?.data?.details?.note;

/**
 * Delete an empty storage location from its detail page (29/11/2026). The button is off while the location holds
 * stock, is locked by a stocktake or has an open task; the server also refuses a location that ever held stock or is
 * named by a document, and that message is shown in the dialog.
 */
export function DeleteLocationAction({ location }: { location: LocationDetail }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<{ message: string; note?: string }>();
  const [operationKey, setOperationKey] = useState('');
  const [remove, { isLoading }] = useDeleteNativeLocationMutation();
  const blocked: [string, string] | undefined = location.stock.length > 0
    ? ['Không xóa được: vị trí còn hàng.', 'Lưu ý: chỉ xóa được vị trí trống; hãy chuyển hết hàng sang vị trí khác trước.']
    : location.locked
      ? ['Không xóa được: vị trí đang khóa kiểm kê.', 'Lưu ý: đợt kiểm kê đang đếm hàng tại vị trí này; chờ đợt kiểm kê kết thúc rồi xóa.']
      : location.openTaskCount > 0
        ? ['Không xóa được: vị trí còn phiếu điều chuyển đang mở.', 'Lưu ý: phiếu đó sẽ lấy hàng ra hoặc đưa hàng vào vị trí này; hoàn tất hoặc hủy phiếu trước.']
        : undefined;

  const start = () => { setError(undefined); setOperationKey(crypto.randomUUID()); setOpen(true); };
  const close = () => { if (!isLoading) setOpen(false); };
  const confirm = async () => {
    setError(undefined);
    try {
      // The same key is reused if the person retries after a lost response, so the delete runs once.
      await remove({ id: location.id, body: { expectedVersion: location.version, idempotencyKey: operationKey } }).unwrap();
      navigate(`/warehouses/${location.warehouseId}?tab=locations`, { replace: true });
    } catch (cause) {
      const note = refusalNote(cause);
      setError({ message: errorText(cause), note: typeof note === 'string' ? note : undefined });
    }
  };

  const button = (
    <Button variant="danger-outline" leftIcon={<DeleteOutlined />} disabled={Boolean(blocked)} onClick={start}>
      Xóa vị trí
    </Button>
  );

  return (
    <>
      {blocked
        ? <Tooltip title={<><div>{blocked[0]}</div><div>{blocked[1]}</div></>}><span className="inline-flex">{button}</span></Tooltip>
        : button}
      <Dialog
        open={open}
        onClose={close}
        title={`Xóa vị trí ${location.code}?`}
        icon={<DeleteOutlined />}
        destroyOnHidden
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={isLoading} onClick={close}>Hủy</Button>
            <Button variant="danger" loading={isLoading} onClick={() => void confirm()}>Xóa vị trí</Button>
          </div>
        )}
      >
        <div className="flex flex-col gap-3 pt-3 text-(length:--font-size-md) text-text-main">
          <p className="m-0">
            Vị trí <strong>{location.code}</strong>{location.name && location.name !== location.code ? ` (${location.name})` : ''} sẽ bị xóa khỏi danh mục và không khôi phục được.
          </p>
          <p className="m-0 text-text-secondary">
            Ô trên bản vẽ 3D đang gắn với vị trí này vẫn giữ nguyên, chỉ bỏ liên kết. Vị trí đã từng chứa hàng hoặc có trong chứng từ thì không xóa được; khi đó hãy ngừng hoạt động vị trí.
          </p>
          {error && <Alert type="error" message={error.message} description={error.note} />}
        </div>
      </Dialog>
    </>
  );
}
