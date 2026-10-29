import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PrinterOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Alert, Breadcrumb, Button, Space, Tag, Typography } from '@shared/ui';
import type { LocationMove } from '@features/location-moves/locationMoveTypes';

const { Title, Text } = Typography;

export interface LocationMoveHeaderProps {
  move: LocationMove;
  isWarehouseOutsideAssignment: boolean;
  onOpenConfirmComplete: () => void;
  onOpenCancelMove: () => void;
  onPrint: () => void;
}

export const LocationMoveHeader: React.FC<LocationMoveHeaderProps> = ({
  move,
  isWarehouseOutsideAssignment,
  onOpenConfirmComplete,
  onOpenCancelMove,
  onPrint,
}) => {
  const navigate = useNavigate();

  const renderStatusTag = () => {
    switch (move.status) {
      case 'completed':
        return (
          <Tag color='success' className='px-3 py-1 text-sm font-semibold'>
            Hoàn tất
          </Tag>
        );
      case 'in_progress':
        return (
          <Tag color='processing' className='px-3 py-1 text-sm font-semibold'>
            Đang chuyển
          </Tag>
        );
      case 'draft':
        return (
          <Tag color='warning' className='px-3 py-1 text-sm font-semibold'>
            Nháp
          </Tag>
        );
      case 'cancelled':
        return (
          <Tag color='default' className='px-3 py-1 text-sm font-semibold'>
            Đã huỷ
          </Tag>
        );
      default:
        return null;
    }
  };

  const isCompletedOrCancelled = move.status === 'completed' || move.status === 'cancelled';

  return (
    <div className='w-full space-y-4'>
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { title: 'Trang chủ', href: '/' },
          { title: 'Chuyển Vị Trí Trong Kho', href: '/location-moves' },
          { title: move.code },
        ]}
      />

      {/* Main Header Row */}
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='space-y-1'>
          <div className='flex flex-wrap items-center gap-3'>
            <Title level={2} className='mb-0! text-gray-900'>
              Phiếu Chuyển Vị Trí: {move.code}
            </Title>
            {renderStatusTag()}
            <Tag className='border-indigo-200 bg-indigo-50 font-medium text-indigo-700'>
              {move.warehouseName}
            </Tag>
            <Tag className='border-purple-200 bg-purple-50 font-medium text-purple-700'>
              Lý do: {move.reason}
            </Tag>
          </div>
          <Text type='secondary' className='text-sm'>
            Ngày tạo: {move.createdAt} • Người lập: {move.creator} ({move.creatorRole})
          </Text>
        </div>

        {/* Action Buttons */}
        <Space wrap size='middle'>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/location-moves')}
            className='border-gray-300! text-gray-700! hover:border-[#11025e]! hover:text-[#11025e]!'
          >
            Quay lại danh sách
          </Button>

          <Button
            icon={<PrinterOutlined />}
            onClick={onPrint}
            className='border-gray-300! text-gray-700! hover:border-[#11025e]! hover:text-[#11025e]!'
          >
            In phiếu
          </Button>

          {!isCompletedOrCancelled && (
            <>
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={onOpenCancelMove}
              >
                Huỷ phiếu
              </Button>

              <Button
                type='primary'
                icon={<CheckCircleOutlined />}
                onClick={onOpenConfirmComplete}
                className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
              >
                Xác nhận hoàn tất
              </Button>
            </>
          )}
        </Space>
      </div>

      {/* Cảnh báo phân quyền kho nếu truy cập kho ngoài phân công */}
      {isWarehouseOutsideAssignment && (
        <Alert
          title='Cảnh báo kho phân công'
          description={`Bạn đang xem phiếu chuyển vị trí thuộc "${move.warehouseName}". Vui lòng lưu ý bạn chỉ có quyền thao tác trực tiếp tại kho được phân công quản lý.`}
          type='warning'
          showIcon
          icon={<WarningOutlined />}
          className='w-full border-amber-200 bg-amber-50'
        />
      )}
    </div>
  );
};

