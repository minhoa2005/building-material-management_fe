import { useState } from 'react';
import { RedoOutlined } from '@ant-design/icons';
import { ActionForm } from '@features/sales-execution';
import { Alert, Button, Form, Input, Modal } from '@shared/ui';
import type { Stocktake } from '../api';
import { requiredRule } from './PlanFields';

/** Statuses from which the Owner may reopen counting (decision 18/11/2026): reconciled and not yet closed. */
export const REOPENABLE_STATUSES = ['RECONCILING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS'];

/**
 * Owner action for a count that proved wrong after reconciliation (e.g. damaged tiles left out): open plans
 * are cancelled, the session returns to counting with its locks kept, and staff record a recount.
 */
export function ReopenCounting({ doc }: { doc: Stocktake }) {
  const [open, setOpen] = useState(false);
  const hasPlan = doc.workflowStatus !== 'RECONCILING';
  return <>
    <Button variant="outline" icon={<RedoOutlined/>} onClick={() => setOpen(true)}>Mở lại bước đếm</Button>
    <Modal open={open} onCancel={() => setOpen(false)} footer={null} destroyOnHidden title={`Mở lại bước đếm ${doc.documentNo}`}>
      <ActionForm title="Xác nhận mở lại bước đếm" url={`/stocktakes/${doc.id}/reopen-counting`} version={doc.version} onDone={() => setOpen(false)}
        prepare={v => ({ reason: v.reason })}>
        <Alert type="warning" showIcon message={`Đợt quay về bước đếm và các vị trí vẫn bị khóa. ${hasPlan ? 'Phương án đang chờ duyệt hoặc đã duyệt sẽ bị hủy (chưa ghi tồn nên tồn kho không đổi). ' : ''}${doc.workflowStatus === 'IN_PROGRESS' ? 'Nếu kho đã chuyển hoặc tách hàng theo phương án cũ, hãy đếm lại theo hiện trạng thực tế. ' : ''}Nhân viên đếm lại các dòng sai (ghi lý do), rồi đối chiếu và lập phương án mới. Số sổ đã từng hiển thị sau đối chiếu nên lần đếm lại không còn là đếm mù.`}/>
        <Form.Item name="reason" label="Lý do mở lại" rules={requiredRule} extra="Người đếm sẽ thấy lý do này; không ghi số lượng cụ thể."><Input.TextArea rows={3} maxLength={2000} aria-label="Lý do mở lại bước đếm"/></Form.Item>
      </ActionForm>
    </Modal>
  </>;
}
