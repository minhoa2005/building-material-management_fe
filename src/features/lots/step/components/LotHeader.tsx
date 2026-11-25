import React from 'react';
import { ArrowLeftOutlined, PlusSquareOutlined, SaveOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Typography, Space } from '@shared/ui';

const { Title, Text } = Typography;

export interface LotHeaderProps {
  onCancel: () => void;
  onSubmit?: () => void;
  submitting?: boolean;
  disabledSubmit?: boolean;
  showSaveButton?: boolean;
}

export const LotHeader: React.FC<LotHeaderProps> = ({
  onCancel,
  onSubmit,
  submitting = false,
  disabledSubmit = false,
  showSaveButton = true,
}) => {
  return (
    <div className='w-full space-y-4 border-b border-[#e6e8f0] pb-4'>
      <Breadcrumb
        items={[
          { title: 'Trang chủ', href: '/' },
          { title: 'Lô Hàng', href: '/lots' },
          { title: 'Tạo Lô Hàng' },
        ]}
      />

      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-3'>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-[#eceafb] text-[#11025e] shadow-2xs'>
            <PlusSquareOutlined className='text-2xl' />
          </div>
          <div>
            <div className='flex items-center gap-2'>
              <Title level={2} className='mb-0! text-xl! font-bold text-text-main sm:text-2xl!'>
                Tạo Lô Hàng Mới (UC-16)
              </Title>
              <span className='rounded-md bg-[#eceafb] px-2 py-0.5 text-xs font-semibold text-[#11025e]'>
                Khai báo nhập kho
              </span>
            </div>
            <Text className='text-sm text-text-secondary'>
              Khai báo mã lô, tone màu sắc độ và cỡ kích thước calibre khi nhập kho hoặc trước khi phân loại.
            </Text>
          </div>
        </div>

        <Space wrap>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={onCancel}
            disabled={submitting}
            className='hover:border-[#11025e]!'
          >
            Quay lại danh sách
          </Button>
          {showSaveButton && onSubmit && (
            <Button
              type='primary'
              icon={<SaveOutlined />}
              onClick={onSubmit}
              loading={submitting}
              disabled={disabledSubmit}
              className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#24128f]!'
            >
              Lưu lô hàng
            </Button>
          )}
        </Space>
      </div>
    </div>
  );
};
