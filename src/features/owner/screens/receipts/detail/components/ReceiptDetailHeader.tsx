import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
  PlayCircleOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Space,
  Tag,
  Typography,
} from '@shared/ui';
import type { GoodsReceipt } from '@features/owner/goodsReceiptTypes';

const { Title, Text } = Typography;

export interface ReceiptDetailHeaderProps {
  receipt: GoodsReceipt;
  isAccountant: boolean;
  onStartInspection: () => void;
  onCompleteReceipt: () => void;
  onCancelReceipt: () => void;
  onPrintReceipt: () => void;
}

const STATUS_TAG_MAP: Record<
  GoodsReceipt['status'],
  { color: string; label: string }
> = {
  draft: { color: 'default', label: 'Bản nháp' },
  inspecting: { color: 'processing', label: 'Đang kiểm hàng' },
  discrepancy_pending: { color: 'warning', label: 'Chờ duyệt chênh lệch' },
  completed: { color: 'success', label: 'Đã hoàn tất' },
  cancelled: { color: 'error', label: 'Đã huỷ' },
};

export const ReceiptDetailHeader: React.FC<ReceiptDetailHeaderProps> = ({
  receipt,
  isAccountant,
  onStartInspection,
  onCompleteReceipt,
  onCancelReceipt,
  onPrintReceipt,
}) => {
  const navigate = useNavigate();
  const statusConfig = STATUS_TAG_MAP[receipt.status] || {
    color: 'default',
    label: receipt.status,
  };

  const isCompleted = receipt.status === 'completed';
  const isCancelled = receipt.status === 'cancelled';
  const isDraft = receipt.status === 'draft';
  const canInspect = !isAccountant && isDraft;
  const canComplete =
    !isAccountant &&
    (receipt.status === 'inspecting' || receipt.status === 'discrepancy_pending');
  const canCancel = !isAccountant && !isCompleted && !isCancelled;

  return (
    <div className='w-full space-y-4'>
      <Breadcrumb
        items={[
          {
            title: (
              <span
                onClick={() => navigate('/receipts')}
                className='cursor-pointer hover:text-indigo-600 transition-colors'
              >
                Phiếu nhập kho
              </span>
            ),
          },
          {
            title: receipt.code,
          },
        ]}
      />

      {isAccountant && (
        <Alert
          type='info'
          showIcon
          icon={<InfoCircleOutlined />}
          message='Chế độ xem Chỉ đọc (Kế toán)'
          description='Bạn đang xem chứng từ phiếu nhập kho ở chế độ tham khảo phục vụ đối soát hóa đơn và công nợ nhà cung cấp. Các thao tác kiểm đếm và hoàn tất chỉ dành cho bộ phận Thủ kho.'
        />
      )}

      <Card className='w-full shadow-sm border border-slate-200'>
        <div className='flex flex-col md:flex-row md:items-center justify-between gap-4'>
          <div className='space-y-1.5'>
            <div className='flex items-center gap-3 flex-wrap'>
              <Button
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/receipts')}
                aria-label='Quay lại'
              >
                Quay lại
              </Button>
              <Title level={4} className='!mb-0 text-slate-800 font-bold'>
                Phiếu nhập {receipt.code}
              </Title>
              <Tag color={statusConfig.color} className='text-xs font-semibold px-2.5 py-0.5'>
                {statusConfig.label}
              </Tag>
              {receipt.supplierInvoiceNumber && (
                <Tag color='cyan' className='text-xs'>
                  HĐ: {receipt.supplierInvoiceNumber}
                </Tag>
              )}
            </div>
            <div className='flex items-center gap-4 text-xs text-slate-500 flex-wrap'>
              <span>
                Kho nhập:{' '}
                <Text strong className='text-slate-700'>
                  {receipt.warehouseName}
                </Text>
              </span>
              <span>•</span>
              <span>
                Nhà cung cấp:{' '}
                <Text strong className='text-slate-700'>
                  {receipt.supplierName}
                </Text>
              </span>
              <span>•</span>
              <span>
                Đơn mua PO:{' '}
                <Button
                  type='link'
                  className='!p-0 !h-auto font-semibold text-xs'
                  onClick={() => navigate(`/purchase-orders/${receipt.purchaseOrderId}`)}
                >
                  {receipt.purchaseOrderCode}
                </Button>
              </span>
              <span>•</span>
              <span>
                Ngày tạo:{' '}
                <Text className='text-slate-600'>{receipt.createdAt}</Text>
              </span>
              <span>•</span>
              <span>
                Người tạo:{' '}
                <Text className='text-slate-600'>{receipt.createdByName}</Text>
              </span>
            </div>
          </div>

          <Space wrap className='justify-end'>
            <Button
              icon={<PrinterOutlined />}
              onClick={onPrintReceipt}
            >
              In phiếu
            </Button>

            {canInspect && (
              <Button
                type='primary'
                icon={<PlayCircleOutlined />}
                onClick={onStartInspection}
                style={{ backgroundColor: '#11025e', borderColor: '#11025e' }}
              >
                Bắt đầu kiểm hàng
              </Button>
            )}

            {canComplete && (
              <Button
                type='primary'
                icon={<CheckCircleOutlined />}
                onClick={onCompleteReceipt}
                style={{ backgroundColor: '#11025e', borderColor: '#11025e' }}
              >
                Hoàn tất phiếu nhập
              </Button>
            )}

            {canCancel && (
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={onCancelReceipt}
              >
                Huỷ phiếu
              </Button>
            )}
          </Space>
        </div>
      </Card>
    </div>
  );
};
