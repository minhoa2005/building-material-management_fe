import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CopyOutlined,
  DeleteOutlined,
  ExportOutlined,
  PlusCircleOutlined,
  PrinterOutlined,
  RollbackOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Button, Tag } from '@shared/ui';
import type { IssueRequest, IssueRequestStatus } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestDetailHeaderProps {
  request: IssueRequest;
  userRole?: string;
  onSendRequest: () => void;
  onOpenCancelModal: () => void;
  onPrint: () => void;
  onReplicate: () => void;
  onBuyAdditional: () => void;
  onCreateReturn: () => void;
  onNavigatePicking: () => void;
}

export const IssueRequestDetailHeader: React.FC<IssueRequestDetailHeaderProps> = React.memo(
  ({
    request,
    userRole,
    onSendRequest,
    onOpenCancelModal,
    onPrint,
    onReplicate,
    onBuyAdditional,
    onCreateReturn,
    onNavigatePicking,
  }) => {
    const navigate = useNavigate();

    const isWarehouseRole = userRole === 'warehouse' || userRole === 'inventory';

    // Status display config
    const getStatusTag = (status: IssueRequestStatus) => {
      switch (status) {
        case 'draft':
          return <Tag color="default">Bản Nháp</Tag>;
        case 'pending':
          return <Tag color="blue">Chờ Xuất Kho</Tag>;
        case 'picking':
          return <Tag color="purple">Đang Soạn Hàng</Tag>;
        case 'dispatched':
          return <Tag color="green">Đã Xuất Kho</Tag>;
        case 'delivered':
          return <Tag color="success">Đã Giao Hàng</Tag>;
        case 'cancelled':
          return <Tag color="error">Đã Huỷ</Tag>;
        default:
          return <Tag>{status}</Tag>;
      }
    };

    return (
      <div className="flex flex-col gap-4 border-b border-border-divider/70 pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/issue-requests')}
              leftIcon={<ArrowLeftOutlined />}
              className="px-2! text-xs text-text-muted hover:text-brand"
            >
              Danh sách yêu cầu
            </Button>
            <span className="text-text-muted">•</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
              <ExportOutlined /> M-S06 • UC-83
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight text-text-main">
              {request.code}
            </h1>
            {getStatusTag(request.status)}
            {request.priority === 'urgent' && (
              <Tag color="warning">Gấp / Khẩn Cấp</Tag>
            )}
            <Tag color="cyan">
              {request.deliveryMethod === 'delivery' ? 'Giao Tận Nơi' : 'Khách Tự Lấy'}
            </Tag>
          </div>

          <p className="mt-1 text-xs text-text-secondary">
            Khách hàng: <strong className="text-text-main">{request.customerName}</strong> • Tạo ngày{' '}
            {request.createdAt} bởi <span className="font-semibold">{request.createdBy}</span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 justify-end">
          {/* Print button available for all */}
          <Button
            variant="outline"
            size="sm"
            onClick={onPrint}
            leftIcon={<PrinterOutlined />}
          >
            In phiếu
          </Button>

          {/* Replicate similar request */}
          <Button
            variant="outline"
            size="sm"
            onClick={onReplicate}
            leftIcon={<CopyOutlined />}
          >
            Tạo lại yêu cầu
          </Button>

          {/* State-specific actions for Sales */}
          {request.status === 'draft' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenCancelModal}
                leftIcon={<DeleteOutlined />}
                className="text-status-error hover:border-status-error"
              >
                Huỷ yêu cầu
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={onSendRequest}
                leftIcon={<SendOutlined />}
              >
                Gửi yêu cầu xuất kho
              </Button>
            </>
          )}

          {request.status === 'pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenCancelModal}
              leftIcon={<DeleteOutlined />}
              className="text-status-error hover:border-status-error"
            >
              Huỷ yêu cầu
            </Button>
          )}

          {(request.status === 'dispatched' || request.status === 'delivered') && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={onBuyAdditional}
                leftIcon={<PlusCircleOutlined />}
              >
                Mua bổ sung cùng lô
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onCreateReturn}
                leftIcon={<RollbackOutlined />}
              >
                Ghi nhận hàng trả
              </Button>
            </>
          )}

          {/* Warehouse action to open picking screen */}
          {isWarehouseRole && (request.status === 'pending' || request.status === 'picking') && (
            <Button
              variant="primary"
              size="sm"
              onClick={onNavigatePicking}
              leftIcon={<ExportOutlined />}
            >
              Soạn hàng tại kho
            </Button>
          )}
        </div>
      </div>
    );
  },
);

IssueRequestDetailHeader.displayName = 'IssueRequestDetailHeader';

