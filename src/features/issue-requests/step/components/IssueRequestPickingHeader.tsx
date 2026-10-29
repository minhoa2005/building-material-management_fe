import React from 'react';
import {
  ArrowLeftOutlined,
  CarryOutOutlined,
  CheckCircleOutlined,
  PrinterOutlined,
  RollbackOutlined,
  SaveOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Button, PageHeader, Space, Tag } from '@shared/ui';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';

interface IssueRequestPickingHeaderProps {
  request: IssueRequest;
  isFullyAssigned: boolean;
  onSaveAllocation: () => void;
  onOpenReturnModal: () => void;
  onOpenConfirmDispatchModal: () => void;
  onOpenDeliveryConfirmModal: () => void;
  onOpenPrintModal: (type: 'picking' | 'dispatch') => void;
}

export const IssueRequestPickingHeader: React.FC<IssueRequestPickingHeaderProps> = React.memo(({
  request,
  isFullyAssigned,
  onSaveAllocation,
  onOpenReturnModal,
  onOpenConfirmDispatchModal,
  onOpenDeliveryConfirmModal,
  onOpenPrintModal,
}) => {
  const navigate = useNavigate();

  const getStatusTag = () => {
    switch (request.status) {
      case 'pending':
        return <Tag color="warning">Chờ xuất kho</Tag>;
      case 'picking':
        return <Tag color="processing">Đang soạn hàng</Tag>;
      case 'dispatched':
        return <Tag color="blue">Đã xuất kho</Tag>;
      case 'delivered':
        return <Tag color="success">Đã giao hàng</Tag>;
      case 'draft':
        return <Tag color="default">Nháp (Trả về Sales)</Tag>;
      default:
        return <Tag color="default">{request.status}</Tag>;
    }
  };

  const isEditable = request.status === 'pending' || request.status === 'picking';

  return (
    <PageHeader
      icon={<CarryOutOutlined className="text-brand-primary" />}
      title={
        <div className="flex flex-wrap items-center gap-3">
          <span>Soạn Hàng & Xác Nhận Xuất Kho</span>
          <span className="font-mono text-base font-semibold text-brand-primary">
            {request.code}
          </span>
          {getStatusTag()}
          {request.priority === 'urgent' && (
            <Tag color="error" className="font-bold">
              Giao gấp
            </Tag>
          )}
        </div>
      }
      subtitle={`Kho xuất: ${request.warehouseName} · Tạo ngày: ${request.createdAt} bởi ${request.createdBy}`}
      breadcrumbItems={[
        { title: 'Yêu Cầu Xuất Kho', path: '/issue-requests' },
        { title: request.code, path: `/issue-requests/${request.id}` },
        { title: 'Soạn Hàng' },
      ]}
      extra={
        <Space size="middle" wrap>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/issue-requests')}
          >
            Quay lại
          </Button>

          {isEditable && (
            <Button
              danger
              icon={<RollbackOutlined />}
              onClick={onOpenReturnModal}
            >
              Trả về Sales
            </Button>
          )}

          {request.status !== 'draft' && request.status !== 'cancelled' && (
            <Button
              icon={<PrinterOutlined />}
              onClick={() =>
                onOpenPrintModal(
                  request.status === 'dispatched' || request.status === 'delivered'
                    ? 'dispatch'
                    : 'picking',
                )
              }
            >
              {request.status === 'dispatched' || request.status === 'delivered'
                ? 'In phiếu xuất kho'
                : 'In phiếu soạn hàng'}
            </Button>
          )}

          {isEditable && (
            <>
              <Button
                icon={<SaveOutlined />}
                onClick={onSaveAllocation}
              >
                Lưu gán lô
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                disabled={!isFullyAssigned}
                onClick={onOpenConfirmDispatchModal}
              >
                Xác nhận xuất kho
              </Button>
            </>
          )}

          {request.status === 'dispatched' && (
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={onOpenDeliveryConfirmModal}
            >
              Xác nhận đã giao
            </Button>
          )}
        </Space>
      }
    />
  );
});

IssueRequestPickingHeader.displayName = 'IssueRequestPickingHeader';

