import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';

import { Tag } from '@shared/ui';

import type { MovementDocType, MovementStockStatus } from '@features/inventory/movementTypes';

export const renderDocTypeTag = (docType: MovementDocType): ReactNode => {
  switch (docType) {
    case 'receipt':
      return <Tag color="green">Nhập kho</Tag>;
    case 'issue':
      return <Tag color="blue">Xuất kho</Tag>;
    case 'location_move':
      return <Tag color="purple">Chuyển vị trí</Tag>;
    case 'transfer':
      return <Tag color="cyan">Chuyển kho</Tag>;
    case 'adjustment':
      return <Tag color="orange">Điều chỉnh tồn</Tag>;
    case 'stocktake':
      return <Tag color="geekblue">Kiểm kê</Tag>;
    case 'customer_return':
      return <Tag color="success">Khách trả hàng</Tag>;
    case 'supplier_return':
      return <Tag color="error">Trả nhà cung cấp</Tag>;
    case 'status_change':
      return <Tag color="warning">Chuyển trạng thái</Tag>;
    default:
      return <Tag>{docType}</Tag>;
  }
};

export const getDocTypeLabel = (docType: MovementDocType): string => {
  switch (docType) {
    case 'receipt':
      return 'Phiếu nhập kho';
    case 'issue':
      return 'Yêu cầu xuất kho';
    case 'location_move':
      return 'Phiếu chuyển vị trí';
    case 'transfer':
      return 'Phiếu điều chuyển kho';
    case 'adjustment':
      return 'Phiếu điều chỉnh kiểm kê';
    case 'stocktake':
      return 'Đợt kiểm kê kho';
    case 'customer_return':
      return 'Đơn trả hàng từ khách';
    case 'supplier_return':
      return 'Phiếu trả hàng nhà cung cấp';
    case 'status_change':
      return 'Phiếu thay đổi trạng thái tồn';
    default:
      return 'Chứng từ giao dịch';
  }
};

export const renderStockStatusTag = (status: MovementStockStatus): ReactNode => {
  switch (status) {
    case 'available':
      return (
        <Tag color="success" icon={<CheckCircleOutlined />}>
          Khả dụng
        </Tag>
      );
    case 'reserved':
      return (
        <Tag color="processing" icon={<LockOutlined />}>
          Giữ chỗ
        </Tag>
      );
    case 'pending':
      return (
        <Tag color="warning" icon={<ClockCircleOutlined />}>
          Chờ xử lý
        </Tag>
      );
    case 'damaged':
      return (
        <Tag color="error" icon={<ExclamationCircleOutlined />}>
          Hư hỏng
        </Tag>
      );
    default:
      return <Tag>{status}</Tag>;
  }
};

export const formatCurrency = (val: number): string => {
  const isNegative = val < 0;
  const absFormatted = Math.abs(val).toLocaleString('vi-VN');
  return `${isNegative ? '-' : ''}${absFormatted} đ`;
};

export const formatArea = (val: number): string => {
  return `${val.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} m²`;
};

export const formatBoxes = (val: number): string => {
  return `${val.toLocaleString('vi-VN')} hộp`;
};

