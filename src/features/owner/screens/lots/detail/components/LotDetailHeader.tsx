import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Button, Space, Tag, Typography } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

const { Title } = Typography;

export interface LotDetailHeaderProps {
  lot: TileLot;
  isOwner: boolean;
  onOpenEditModal: () => void;
}

export const LotDetailHeader: React.FC<LotDetailHeaderProps> = ({
  lot,
  isOwner,
  onOpenEditModal,
}) => {
  const navigate = useNavigate();

  const renderQualityTag = () => {
    switch (lot.qualityStatus) {
      case 'quarantine':
        return (
          <Tag color='error' icon={<LockOutlined />} className='font-semibold'>
            Phong toả
          </Tag>
        );
      case 'monitoring':
        return (
          <Tag
            color='warning'
            icon={<ExclamationCircleOutlined />}
            className='font-semibold'
          >
            Theo dõi
          </Tag>
        );
      case 'normal':
      default:
        return (
          <Tag
            color='success'
            icon={<CheckCircleOutlined />}
            className='font-semibold'
          >
            Bình thường
          </Tag>
        );
    }
  };

  return (
    <div className='w-full space-y-4'>
      {/* 1. Breadcrumbs */}
      <Breadcrumb
        items={[
          { title: 'Trang chủ', href: '/' },
          { title: 'Lô Hàng', href: '/lots' },
          { title: `Lô: ${lot.lotNumber}` },
        ]}
      />

      {/* 2. Main Header Row */}
      <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
        <div className='space-y-1.5'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <Title level={2} className='mb-0! font-mono text-gray-900'>
              {lot.lotNumber}
            </Title>

            {renderQualityTag()}

            {lot.isOddLot && (
              <Tag color='orange' className='font-semibold'>
                Lô lẻ
              </Tag>
            )}

            {lot.grade && (
              <Tag color='blue' className='font-semibold'>
                Phẩm cấp: {lot.grade}
              </Tag>
            )}

            {lot.factoryBatchCode && (
              <span className='rounded border border-gray-200 bg-gray-50 px-2 py-0.5 font-mono text-xs text-gray-600'>
                {lot.factoryBatchCode}
              </span>
            )}
          </div>

          <div className='flex flex-wrap items-center gap-2 text-sm text-gray-500'>
            <span className='font-medium text-gray-900'>{lot.productName}</span>
            <span>•</span>
            <span className='font-mono font-semibold text-indigo-700'>
              SKU: {lot.productSku}
            </span>
            <span>•</span>
            <span>Nhà cung cấp: {lot.supplierName}</span>
          </div>
        </div>

        {/* 3. Action Buttons */}
        <Space wrap>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/lots')}
          >
            Quay lại
          </Button>

          <Button
            type='default'
            icon={<SearchOutlined />}
            onClick={() => navigate(`/lots/${lot.id}/trace`)}
            className='border-indigo-300! text-indigo-800! hover:border-indigo-600!'
          >
            Truy xuất nguồn gốc (UC-109)
          </Button>

          {isOwner && (
            <Button
              type='primary'
              icon={<EditOutlined />}
              onClick={onOpenEditModal}
              className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
            >
              Sửa thông tin lô (UC-17)
            </Button>
          )}
        </Space>
      </div>
    </div>
  );
};
