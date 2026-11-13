import { useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CheckSquareOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Button, PageContainer, PageHeader, Result } from '@shared/ui';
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
    <PageContainer>
      <PageHeader
        title="Tạo yêu cầu bổ sung hàng"
        icon={<CheckSquareOutlined />}
        breadcrumbItems={[
          { title: 'Bổ sung hàng', path: '/replenishments' },
          'Tạo yêu cầu mới',
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          leftIcon={<ArrowLeftOutlined />}
          onClick={() => navigate('/replenishments')}
        >
          Quay lại
        </Button>
      </div>
      <ReplenishmentDraftEditor
        onCancel={() => navigate('/replenishments')}
        onSaved={({ id }) => {
          navigate(`/replenishments/${id}`);
        }}
      />
    </PageContainer>
  );
};

export default ReplenishmentCreatePage;
