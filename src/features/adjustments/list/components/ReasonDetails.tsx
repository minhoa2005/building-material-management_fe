import { useState } from 'react';
import { Button, Modal } from '@shared/ui';

type Props = { reason?: string | null; documentNo: string };

export function ReasonDetails({ reason, documentNo }: Props) {
  const [open, setOpen] = useState(false);
  const text = reason?.trim();

  if (!text) return <span>Chưa có dữ liệu</span>;

  return <div className="flex max-w-2xs items-start gap-2">
    <span className="min-w-0 flex-1 line-clamp-2 whitespace-pre-line break-words">{text}</span>
    <Button variant="link" size="sm" className="shrink-0" onClick={() => setOpen(true)}>Xem chi tiết</Button>
    <Modal title={`Lý do đề xuất · ${documentNo}`} open={open} onCancel={() => setOpen(false)} footer={null}>
      <p className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words">{text}</p>
    </Modal>
  </div>;
}
