import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileDoneOutlined,
  InfoCircleOutlined,
  ShopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Tag,
  Typography,
} from '@shared/ui';
import type { GoodsReceipt, GoodsReceiptStatus } from '@features/receipts/goodsReceiptTypes';
import { GOODS_RECEIPT_STATUS_LABELS } from '@features/receipts/goodsReceiptTypes';

const { Title, Text } = Typography;

export interface ReceiptDetailHeaderProps {
  receipt: GoodsReceipt;
  isAccountant: boolean;
  inspectionProgress: {
    inspected: number;
    total: number;
    percent: number;
    passed: number;
    defect: number;
  };
}

const STATUS_CONFIG: Record<
  GoodsReceiptStatus,
  { color: string; icon: React.ReactNode }
> = {
  draft: { color: 'default', icon: <InfoCircleOutlined /> },
  inspecting: { color: 'processing', icon: <SyncOutlined spin /> },
  discrepancy_pending: { color: 'warning', icon: <ExclamationCircleOutlined /> },
  completed: { color: 'success', icon: <CheckCircleOutlined /> },
  cancelled: { color: 'error', icon: <ExclamationCircleOutlined /> },
};

export const ReceiptDetailHeader: React.FC<ReceiptDetailHeaderProps> = ({
  receipt,
  isAccountant,
  inspectionProgress,
}) => {
  const navigate = useNavigate();
  const statusCfg = STATUS_CONFIG[receipt.status] || {
    color: 'default',
    icon: <InfoCircleOutlined />,
  };

  return (
    <div className='w-full space-y-4'>
      <Breadcrumb
        items={[
          {
            title: (
              <span
                onClick={() => navigate('/receipts')}
                className='cursor-pointer text-slate-600 hover:text-brand transition-colors'
              >
                Danh sách phiếu nhập
              </span>
            ),
          },
          {
            title: <span className='font-semibold text-slate-900'>{receipt.code}</span>,
          },
        ]}
      />

      {isAccountant && (
        <Alert
          type='info'
          showIcon
          icon={<InfoCircleOutlined />}
          title='Chế độ xem đối soát Kế toán (M-K13)'
          description='Kế toán xem chi tiết số lượng thực nhận, đơn giá, thành tiền và chứng từ đính kèm. Thao tác kiểm hàng và xếp kho thuộc quyền hạn của Thủ kho.'
        />
      )}

      <Card className='w-full shadow-sm border border-slate-200'>
        <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-4'>
          <div className='space-y-2'>
            <div className='flex items-center gap-3 flex-wrap'>
              <Button
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/receipts')}
              >
                Quay lại
              </Button>
              <div className='flex items-center gap-2'>
                <FileDoneOutlined className='text-brand text-xl' />
                <Title level={4} className='mb-0! text-slate-800 font-bold'>
                  {receipt.code}
                </Title>
              </div>
              <Tag
                color={statusCfg.color}
                icon={statusCfg.icon}
                className='text-xs font-semibold px-2.5 py-0.5'
              >
                {GOODS_RECEIPT_STATUS_LABELS[receipt.status]}
              </Tag>
              {receipt.supplierDocumentNumber && (
                <Tag className='text-xs bg-slate-50 text-slate-700 border-slate-300'>
                  Số CT NCC: {receipt.supplierDocumentNumber}
                </Tag>
              )}
            </div>

            <div className='flex items-center gap-3 text-xs text-slate-500 flex-wrap'>
              <span className='flex items-center gap-1'>
                <ShopOutlined className='text-slate-400' />
                Kho: <Text strong className='text-slate-700'>{receipt.warehouseName}</Text>
              </span>
              <span>•</span>
              <span>
                NCC: <Text strong className='text-slate-700'>{receipt.supplierName}</Text>
              </span>
              <span>•</span>
              <span>
                PO nguồn:{' '}
                <Button
                  type='link'
                  className='p-0! h-auto! font-semibold text-xs text-brand'
                  onClick={() => navigate(`/purchase-orders/${receipt.purchaseOrderId}`)}
                >
                  {receipt.purchaseOrderCode}
                </Button>
              </span>
              <span>•</span>
              <span>
                Ngày nhận:{' '}
                <Text className='text-slate-700'>{receipt.receivedAt}</Text>
              </span>
              <span>•</span>
              <span>
                Người tạo:{' '}
                <Text className='text-slate-700'>{receipt.createdBy}</Text>
              </span>
            </div>
          </div>

          {/* Inspection progress */}
          <div className='bg-slate-50 p-3 rounded-lg border border-slate-200 min-w-[240px]'>
            <div className='flex items-center justify-between text-xs mb-1.5'>
              <span className='text-slate-600 font-medium'>Tiến độ kiểm hàng:</span>
              <span className='font-bold text-slate-800'>
                {inspectionProgress.inspected} / {inspectionProgress.total} dòng ({inspectionProgress.percent}%)
              </span>
            </div>
            <div className='w-full bg-slate-200 rounded-full h-2 overflow-hidden my-1'>
              <div
                className={`h-2 rounded-full transition-all duration-300 ${
                  inspectionProgress.percent === 100 ? 'bg-emerald-600' : 'bg-brand'
                }`}
                style={{ width: `${inspectionProgress.percent}%` }}
              />
            </div>
            <div className='flex justify-between text-[11px] text-slate-500 mt-1'>
              <span>Đạt: <strong className='text-emerald-700'>{inspectionProgress.passed}</strong></span>
              <span>Lỗi/Chưa đạt: <strong className='text-rose-700'>{inspectionProgress.defect}</strong></span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

