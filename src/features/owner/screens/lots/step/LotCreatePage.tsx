import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, PlusSquareOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Typography, message } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';
import { LotForm, type LotFormInitialValues } from './components/LotForm';

const { Title, Text } = Typography;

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
      {/* 1. Breadcrumbs */}
      <div className='w-full space-y-4'>
        <Breadcrumb
          items={[
            { title: 'Trang chủ', href: '/' },
            { title: 'Lô Hàng', href: '/lots' },
            { title: 'Tạo Lô Hàng' },
          ]}
        />

        {/* 2. Page Header */}
        <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex items-center gap-3'>
            <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 shadow-2xs'>
              <PlusSquareOutlined className='text-xl' />
            </div>
            <div>
              <Title level={2} className='!mb-0 text-gray-900'>
                Tạo Lô Hàng Mới (UC-16)
              </Title>
              <Text className='text-sm text-gray-500'>
                Khai báo mã lô, tone màu sắc độ và cỡ kích thước calibre khi nhập kho hoặc trước khi phân loại.
              </Text>
            </div>
          </div>

          <div>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleCancel}
              className='hover:!border-indigo-600'
            >
              Quay lại danh sách
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Form Section (Max form width ~640px) */}
      <div className='w-full flex justify-center'>
        <div className='w-full max-w-[640px]'>
          <LotForm
            initialValues={initialValues}
            onSuccess={handleSuccess}
            onCancel={handleCancel}
            isModal={false}
          />
        </div>
      </div>
    </div>
  );
};
