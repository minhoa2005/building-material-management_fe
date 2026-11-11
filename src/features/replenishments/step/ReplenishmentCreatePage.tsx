import { useNavigate } from 'react-router-dom';
import { CheckSquareOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { PageHeader, Result } from '@shared/ui';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';

export const ReplenishmentCreatePage: React.FC = () => {
  const canCreate = useHasPermission('replenishment_request:create');
  const navigate = useNavigate();


  if (!canCreate) {
    return (
      <Result
        status="403"
        title="Truy cập bị từ chối"
        subTitle="Bạn chưa được cấp quyền tạo yêu cầu bổ sung hàng."
      />
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Tạo yêu cầu bổ sung hàng"
        icon={<CheckSquareOutlined />}
        breadcrumbItems={[
          { title: 'Bổ sung hàng', path: '/replenishments' },
          'Tạo yêu cầu mới',
        ]}
      />
      <ReplenishmentDraftEditor
        onCancel={() => navigate('/replenishments')}
        onSaved={({ id }) => {
          navigate(`/replenishments/${id}`);
        }}
      />
    </div>
  );
};

export default ReplenishmentCreatePage;
