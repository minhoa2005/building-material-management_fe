import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumb, Button, Typography } from '@shared/ui';
import {
  DownloadOutlined,
  HomeOutlined,
  PlusOutlined,
  UndoOutlined,
} from '@ant-design/icons';

const { Title, Text } = Typography;

export interface CustomerReturnsListHeaderProps {
  isSales: boolean;
  isWarehouse: boolean;
  isAccountant: boolean;
  isOwner: boolean;
  assignedWarehouseName?: string;
  onExportCsv: () => void;
}

export const CustomerReturnsListHeader: React.FC<CustomerReturnsListHeaderProps> = ({
  isSales,
  isWarehouse,
  isAccountant,
  isOwner,
  assignedWarehouseName,
  onExportCsv,
}) => {
  const navigate = useNavigate();

  let roleSubtitle = 'Danh sách và trạng thái xử lý các phiếu hàng khách trả về kho';
  if (isWarehouse) {
    roleSubtitle = `Hàng khách trả chờ tiếp nhận và kiểm đếm ${assignedWarehouseName ? `tại ${assignedWarehouseName}` : ''} (M-N35)`;
  } else if (isAccountant) {
    roleSubtitle = 'Theo dõi hàng khách trả đã nhập kho để hạch toán giảm trừ doanh thu (M-K15 · UC-90)';
  } else if (isSales) {
    roleSubtitle = 'Ghi nhận yêu cầu gạch khách trả và theo dõi tình trạng tiếp nhận kho (M-S09)';
  }

  return (
    <div className='w-full space-y-3 pb-2 border-b border-gray-200'>
      <Breadcrumb
        items={[
          {
            title: (
              <span
                className='flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 cursor-pointer'
                onClick={() => navigate('/')}
              >
                <HomeOutlined />
                Trang chủ
              </span>
            ),
          },
          {
            title: <span className='text-xs font-semibold text-gray-800'>Hàng Khách Trả</span>,
          },
        ]}
      />

      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex items-center gap-3'>
          <div className='w-10 h-10 rounded-lg bg-purple-50 text-[#11025e] flex items-center justify-center text-xl'>
            <UndoOutlined />
          </div>
          <div>
            <div className='flex items-center gap-2'>
              <Title level={4} className='mb-0! text-[#11025e]!'>
                Hàng Khách Trả
              </Title>
              <span className='text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-600'>
                {isWarehouse ? 'M-N35' : isAccountant ? 'M-K15' : 'M-S09'}
              </span>
            </div>
            <Text type='secondary' className='text-xs'>
              {roleSubtitle}
            </Text>
          </div>
        </div>

        <div className='flex items-center gap-2.5'>
          <Button icon={<DownloadOutlined />} onClick={onExportCsv}>
            Xuất CSV
          </Button>

          {(isSales || isOwner) && (
            <Button
              type='primary'
              className='bg-[#11025e]! border-[#11025e]!'
              icon={<PlusOutlined />}
              onClick={() => navigate('/returns/create')}
            >
              + Ghi nhận hàng trả
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
