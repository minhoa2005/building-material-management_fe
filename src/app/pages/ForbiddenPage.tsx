import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Result } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên', owner: 'Chủ cửa hàng', warehouse: 'Nhân viên kho', accountant: 'Kế toán', sales: 'Nhân viên bán hàng',
};

/** 403: says which role was refused and what to do next instead of a bare "Về trang chủ" (25/11/2026). */
export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const roleLabel = ROLE_LABELS[(role || '').toLowerCase()];

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle={
          <span className="block max-w-md">
            {roleLabel ? `Vai trò ${roleLabel} của bạn` : 'Tài khoản của bạn'} chưa được cấp quyền mở trang này.
            Nếu công việc cần trang này, hãy liên hệ Quản trị viên để được cấp quyền.
          </span>
        }
        extra={
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => navigate(-1)}>Quay lại</Button>
            <Button variant="primary" onClick={() => navigate('/')}>Về trang chủ</Button>
          </div>
        }
      />
    </div>
  );
};

export default ForbiddenPage;
