import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@shared/ui';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-7xl font-extrabold text-red-600">403</h1>
      <h2 className="mt-4 text-2xl font-semibold text-gray-700">
        Access Forbidden
      </h2>
      <p className="mt-2 max-w-md text-gray-500">
        You do not have permission to view or perform operations on this resource.
      </p>
      <div className="mt-6">
        <Button type="primary" onClick={() => navigate('/')}>
          Back to Home
        </Button>
      </div>
    </div>
  );
};

export default ForbiddenPage;
