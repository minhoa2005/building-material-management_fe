import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckSquareOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import { Card, PageHeader, Result } from '@shared/ui';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';

export const ReplenishmentCreatePage: React.FC = () => {
  const role = useCurrentRole();
  const navigate = useNavigate();
  const canCreate = role === 'warehouse' || role === 'sales';

  if (!canCreate) {
    return (
      <Result
        status="403"
        title="Truy cập bị từ chối"
        subTitle="Chỉ nhân viên Kho (Warehouse) hoặc Kinh doanh (Sales) mới có quyền tạo yêu cầu bổ sung hàng."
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
      <Card>
        <ReplenishmentDraftEditor
          onCancel={() => navigate('/replenishments')}
          onSaved={({ id }) => {
            navigate(`/replenishments/${id}`);
          }}
        />
      </Card>
    </div>
  );
};

export default ReplenishmentCreatePage;
