import { useNavigate } from 'react-router-dom';
import { CheckSquareOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import { Card, PageHeader, Result, message } from '@shared/ui';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';

export function ReplenishmentCreatePage() {
  const role = useCurrentRole();
  const navigate = useNavigate();
  if (role !== 'accountant') return <Result status="403" title="Bạn không có quyền tạo yêu cầu bổ sung." />;
  return <div className="mx-auto w-full min-w-0 max-w-4xl space-y-6 p-6">
    <PageHeader title="Tạo yêu cầu bổ sung hàng" icon={<CheckSquareOutlined />} breadcrumbItems={[{ title: 'Bổ sung hàng', path: '/replenishments' }, 'Tạo yêu cầu']} />
    <Card><ReplenishmentDraftEditor onCancel={() => navigate('/replenishments')} onSaved={(order) => { message.success(order.status === 'pending' ? 'Đã gửi yêu cầu cho chủ cửa hàng duyệt.' : 'Đã lưu nháp yêu cầu.'); navigate(`/replenishments/${order.id}`); }} /></Card>
  </div>;
}
