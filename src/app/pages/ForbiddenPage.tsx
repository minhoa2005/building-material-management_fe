import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Result } from '@shared/ui';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Result
        status="403"
        title="403"
        subTitle="Bạn không có quyền truy cập vào tài nguyên này."
        extra={
          <Button variant="primary" onClick={() => navigate('/')}>
            Về trang chủ
          </Button>
        }
      />
    </div>
  );
};

export default ForbiddenPage;
