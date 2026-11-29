import { useState } from 'react';
import { StopOutlined } from '@ant-design/icons';
import { ActionForm } from '@shared/components/DocumentActionForm';
import { Alert, Button, Form, Input, Modal } from '@shared/ui';
import type { Stocktake } from '../api';
import { requiredRule } from './formRules';

/** Statuses the Owner may cancel; the server also refuses once any line was settled (stock already posted). */
export const CANCELLABLE_STATUSES = ['PLANNED', 'COUNTING', 'RECONCILING'];

/** Owner cancellation behind a confirmation dialog that states the consequences and requires a reason. */
export function CancelStocktake({ doc }: { doc: Stocktake }) {
  const [open, setOpen] = useState(false);
  const frozen = doc.workflowStatus !== 'PLANNED';
  return <>
    <Button variant="danger-outline" icon={<StopOutlined/>} onClick={() => setOpen(true)}>Hủy phiếu kiểm kho</Button>
    <Modal open={open} onCancel={() => setOpen(false)} footer={null} destroyOnHidden title={`Hủy phiếu ${doc.documentNo}`}>
      <ActionForm title="Xác nhận hủy phiếu" url={`/stocktakes/${doc.id}/cancel`} version={doc.version} onDone={() => setOpen(false)}
        prepare={v => ({ reason: v.reason })}>
        <Alert type="warning" showIcon message={frozen
          ? 'Hủy sẽ mở khóa toàn bộ vị trí trong phạm vi. Kết quả đếm được giữ làm lịch sử, tồn kho không thay đổi. Không thể mở lại phiếu đã hủy.'
          : 'Phiếu chưa kích hoạt nên chưa khóa vị trí. Không thể mở lại phiếu đã hủy.'}/>
        <Form.Item name="reason" label="Lý do hủy" rules={requiredRule}><Input.TextArea rows={3} maxLength={2000} aria-label="Lý do hủy"/></Form.Item>
      </ActionForm>
    </Modal>
  </>;
}
