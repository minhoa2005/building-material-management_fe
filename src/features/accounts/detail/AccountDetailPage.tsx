import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { MailOutlined } from '@ant-design/icons';
import { Alert, Button, EmailChangeDialog, Form, Tag } from '@shared/ui';
import { getCurrentUser, useHasPermission } from '@shared/hooks/useCurrentRole';
import { useConfirmUserEmailMutation, useGetUserByIdQuery, useRequestUserEmailOtpMutation, useUpdateUserMutation, useToggleUserStatusMutation, useUserOptionsQuery, type UpdateUserPayload } from '../api/accountsApi';
import { AccountFields } from '../components/AccountFields';
import { AccountStatusModal } from '../components/AccountStatusModal';
import dayjs from 'dayjs';
import '../accounts.css';

export function AccountDetailPage() {
  const { id = '' } = useParams();
  const allowed = useHasPermission('user:update');
  const { data, error, isLoading: loadingAccount, refetch } = useGetUserByIdQuery(id);
  const options = useUserOptionsQuery();
  const [update, { isLoading }] = useUpdateUserMutation();
  const [status, { isLoading: changing }] = useToggleUserStatusMutation();
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [changingEmail, setChangingEmail] = useState(false);
  const [requestEmailOtp] = useRequestUserEmailOtpMutation();
  const [confirmEmail] = useConfirmUserEmailMutation();
  const account = data?.data;
  const report = (e: unknown) => { setSuccess(''); setFailure((e as { data?: { message?: string } })?.data?.message || 'Không lưu được tài khoản. Vui lòng thử lại.'); };
  const save = async (values: UpdateUserPayload & { email?: string }) => {
    if (!allowed || !account || !options.data || options.error) return;
    const changes: UpdateUserPayload = {};
    if (values.fullName?.trim() !== account.fullName) changes.fullName = values.fullName?.trim();
    if ((values.phone?.trim() ?? '') !== (account.phone ?? '')) changes.phone = values.phone?.trim() ?? '';
    if (values.roleCode !== account.role.toUpperCase()) changes.roleCode = values.roleCode;
    if ([...(values.warehouseIds ?? [])].sort().join('|') !== [...(account.warehouseIds ?? [])].sort().join('|')) changes.warehouseIds = values.warehouseIds ?? [];
    try {
      if (Object.keys(changes).length) await update({ id, data: changes }).unwrap();
      setFailure(''); setSuccess(Object.keys(changes).length ? 'Đã lưu thông tin tài khoản.' : 'Thông tin tài khoản chưa có thay đổi.');
    } catch (e) { report(e); }
  };
  const roleName = options.data?.data.roles.find(r => r.code.toLowerCase() === account?.role.toLowerCase())?.name || account?.role;
  const warehouses = account?.warehouseIds?.map(warehouseId => options.data?.data.warehouses.find(w => w.id === warehouseId)?.name || 'Kho đã phân công').join(', ');
  return <div className="admin-page"><header className="admin-heading"><div><h1>Chi tiết tài khoản</h1><p>{account ? `${account.username} · ${account.fullName}` : 'Thông tin nhân viên và quyền truy cập'}</p></div><Button variant="outline" to="/accounts">Về danh sách</Button></header>
    {error && <Alert type="error" message="Không tải được tài khoản." action={<Button variant="outline" onClick={() => void refetch()}>Thử lại</Button>} />}
    {loadingAccount && <p role="status">Đang tải tài khoản…</p>}
    {failure && <Alert type="error" message={failure} />}{success && <Alert type="success" message={success} />}
    {account && !error && <><section className="admin-panel"><div className="admin-heading"><h2>{account.fullName}</h2><Tag color={account.status === 'active' ? 'green' : 'red'}>{account.status === 'active' ? 'Hoạt động' : 'Đã vô hiệu hóa'}</Tag></div>
      <dl className="admin-summary"><div><dt>Tên đăng nhập</dt><dd>{account.username}</dd></div><div><dt>Vai trò</dt><dd>{roleName}</dd></div><div><dt>Email</dt><dd>{account.email || 'Chưa cập nhật'}{allowed && <> <Button variant="link" size="sm" leftIcon={<MailOutlined aria-hidden="true" />} onClick={() => setChangingEmail(true)}>Đổi email</Button></>}</dd></div><div><dt>Điện thoại</dt><dd>{account.phone || 'Chưa cập nhật'}</dd></div><div><dt>Đăng nhập gần nhất</dt><dd>{account.lastLogin ? dayjs(account.lastLogin).format('DD/MM/YYYY HH:mm') : 'Chưa ghi nhận'}</dd></div><div><dt>Kho được phân công</dt><dd>{warehouses || 'Chưa phân công'}</dd></div>{account.status === 'inactive' && <div><dt>Lý do khoá</dt><dd>{account.lockReason || 'Không có lý do (dữ liệu cũ)'}</dd></div>}</dl>
    </section>
    {allowed && <section className="admin-panel"><h2>Cập nhật thông tin</h2><Form key={JSON.stringify(account)} layout="vertical" disabled={isLoading || changing}
      initialValues={{ fullName: account.fullName, email: account.email, phone: account.phone, roleCode: account.role.toUpperCase(), warehouseIds: account.warehouseIds || [] }} onFinish={save}>
      <AccountFields editing currentRole={account.role.toUpperCase()} currentWarehouseIds={account.warehouseIds} />
      <div className="admin-save-bar"><Button htmlType="submit" loading={isLoading} disabled={!options.data || !!options.error || changing}>Lưu thay đổi</Button></div>
    </Form></section>}
    {allowed && <section className="admin-panel"><div className="admin-heading"><div><h2>Trạng thái truy cập</h2><p className="admin-muted">Tài khoản bị vô hiệu hóa không thể tiếp tục sử dụng hệ thống.</p></div>
      <Button variant={account.status === 'active' ? 'danger-outline' : 'outline'} disabled={isLoading || changing || account.status === 'active' && getCurrentUser()?.id === id} onClick={() => setConfirmStatus(true)}>{account.status === 'active' ? 'Vô hiệu hóa tài khoản' : 'Kích hoạt tài khoản'}</Button>
    </div></section>}
    {allowed && <EmailChangeDialog open={changingEmail} adminMode onClose={() => setChangingEmail(false)} currentEmail={account.email}
      subject={`Tài khoản ${account.username} · ${account.fullName}`}
      requestOtp={async newEmail => (await requestEmailOtp({ id, newEmail }).unwrap()).data}
      confirmOtp={async (challengeToken, otp) => { await confirmEmail({ id, challengeToken, otp }).unwrap(); }}
      onChanged={email => { setFailure(''); setSuccess(`Đã đổi email tài khoản thành ${email}.`); }} />}
    {confirmStatus && <AccountStatusModal username={account.username} active={account.status === 'active'} loading={changing} onCancel={() => { if (!changing) setConfirmStatus(false); }} onConfirm={async reason => {
      try { await status({ id, isActive: account.status !== 'active', reason }).unwrap(); setConfirmStatus(false); setFailure(''); setSuccess('Đã cập nhật trạng thái tài khoản.'); } catch (e) { setConfirmStatus(false); report(e); }
    }} />}</>}
  </div>;
}
export default AccountDetailPage;
