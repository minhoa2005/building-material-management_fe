import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { message } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';
import {
  LotHeader,
  LotForm,
  type LotFormInitialValues,
} from './components';

export const LotCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const receiptCode =
    searchParams.get('receiptCode') || searchParams.get('receiptId') || '';
  const productId = searchParams.get('productId') || '';
  const supplierName = searchParams.get('supplierName') || '';

  const initialValues: LotFormInitialValues = {
    productId: productId || undefined,
    importDocNumber: receiptCode || undefined,
    supplierName: supplierName || undefined,
  };

  const handleSuccess = (newLot: TileLot) => {
    message.success(`Tạo lô hàng ${newLot.lotNumber} thành công!`);
    navigate(`/lots/${newLot.id}`);
  };

  const handleCancel = () => {
    navigate('/lots');
  };

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header with Breadcrumbs & Title */}
      <LotHeader
        onCancel={handleCancel}
        showSaveButton={false}
      />

      {/* 2. Full-Width 100% Fluid Form Section */}
      <div className='w-full min-w-0'>
        <LotForm
          initialValues={initialValues}
          onSuccess={handleSuccess}
          onCancel={handleCancel}
          isModal={false}
        />
      </div>
    </div>
  );
};
