import { useState } from 'react';
import { Form, Input, Modal } from '@shared/ui';

export function AccountStatusModal({ username, active, loading, onCancel, onConfirm }: {
  username: string; active: boolean; loading: boolean; onCancel: () => void;
  onConfirm: (reason?: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  return <Modal open title={active ? 'Khoá tài khoản?' : 'Mở khoá tài khoản?'} okText={active ? 'Khoá tài khoản' : 'Mở khoá'}
    okButtonProps={{ disabled: active && !reason.trim() }} confirmLoading={loading} onCancel={onCancel}
    onOk={() => void onConfirm(active ? reason.trim() : undefined)}>
    <p>Tài khoản: <strong>{username}</strong></p>
    {active && <Form.Item label="Lý do khoá" required help="Lý do sẽ được lưu cùng tài khoản và nhật ký.">
      <Input.TextArea aria-label="Lý do khoá" value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} showCount rows={3} placeholder="Nhập lý do khoá tài khoản" />
    </Form.Item>}
  </Modal>;
}
