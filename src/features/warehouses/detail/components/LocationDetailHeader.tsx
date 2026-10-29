import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  EnvironmentOutlined,
  HomeOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Breadcrumb,
  Button,
  Tag,
  Typography,
} from '@shared/ui';
import type { WarehouseLocation } from '@features/warehouses/types';

const { Title, Text } = Typography;

export interface LocationDetailHeaderProps {
  location: WarehouseLocation;
  isOtherWarehouse?: boolean;
}

export const renderLocationTypeName = (type: WarehouseLocation['type']): string => {
  switch (type) {
    case 'pallet_rack':
      return 'Kệ Selective (Pallet)';
    case 'floor':
      return 'Sàn Bulk (Xếp bệt)';
    case 'yard':
      return 'Bãi Ngoài Trời';
    case 'quarantine':
      return 'Khu Cách Ly Kiểm Định';
    case 'defect':
      return 'Khu Hàng Lỗi Nứt Vỡ';
    default:
      return 'Kệ Kho Tiêu Chuẩn';
  }
};

export const LocationDetailHeader: React.FC<LocationDetailHeaderProps> = ({
  location,
  isOtherWarehouse = false,
}) => {
  const navigate = useNavigate();

  const handleCreateMove = () => {
    navigate(
      `/location-moves?fromLocationId=${encodeURIComponent(location.id)}&fromLocationCode=${encodeURIComponent(location.code)}`,
    );
  };

  return (
    <div className="flex flex-col gap-3 border-b border-border-divider pb-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Title & Status */}
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <Title level={2} className="mb-0! flex items-center gap-2 text-2xl! font-bold! text-text-main">
              <EnvironmentOutlined className="text-brand-primary" />
              <span>Chi Tiết Vị Trí</span>
              <span className="font-mono text-xl font-bold text-brand-primary">
                {location.code}
              </span>
            </Title>

            <Tag
              color={location.status === 'active' ? 'success' : 'error'}
              className="font-medium px-2 py-0.5 text-xs"
            >
              {location.status === 'active' ? 'Đang dùng' : 'Ngừng dùng'}
            </Tag>

            <Tag color="processing" className="font-medium px-2 py-0.5 text-xs">
              {renderLocationTypeName(location.type)}
            </Tag>

            {isOtherWarehouse && (
              <Tag color="warning" className="font-medium px-2 py-0.5 text-xs">
                Kho ngoài phân công
              </Tag>
            )}
          </div>

          <Text className="text-[13px] text-text-muted">
            Kho lưu trữ: <strong className="text-text-main">{location.warehouseName}</strong> · Khu vực:{' '}
            <strong className="text-text-main">{location.zone}</strong> · Thứ tự lấy hàng:{' '}
            <strong className="text-text-main">#{location.pickOrder}</strong>
          </Text>

          {/* Breadcrumb */}
          <Breadcrumb
            className="mt-1 text-xs"
            items={[
              {
                title: (
                  <span
                    className="cursor-pointer text-text-muted hover:text-brand-primary inline-flex items-center gap-1"
                    onClick={() => navigate('/')}
                  >
                    <HomeOutlined /> Trang chủ
                  </span>
                ),
              },
              {
                title: (
                  <span
                    className="cursor-pointer text-text-muted hover:text-brand-primary"
                    onClick={() => navigate('/warehouses')}
                  >
                    Kho & Vị Trí
                  </span>
                ),
              },
              {
                title: <span className="font-medium text-text-main">{location.code}</span>,
              },
            ]}
          />
        </div>

        {/* Right: Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/warehouses')}
          >
            Quay lại
          </Button>

          <Button
            type="primary"
            icon={<SwapOutlined />}
            onClick={handleCreateMove}
          >
            Tạo phiếu chuyển vị trí từ đây
          </Button>
        </div>
      </div>
    </div>
  );
};

