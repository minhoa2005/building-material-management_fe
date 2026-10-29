import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AccountBookOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  LeftOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Button, Tag, Space, Typography } from '@shared/ui';
import {
  CUSTOMER_RETURN_STATUS_META,
  type CustomerReturn,
} from '@features/customer-returns/customerReturnTypes';

const { Title, Text } = Typography;

export interface CustomerReturnDetailHeaderProps {
  returnData: CustomerReturn;
  isWarehouse: boolean;
  isAccountant: boolean;
  isSales: boolean;
  isOwner: boolean;
  onOpenConfirmModal: () => void;
  onOpenRejectModal: () => void;
  onOpenAccountingModal: () => void;
  onPrint: () => void;
}

export const CustomerReturnDetailHeader: FC<CustomerReturnDetailHeaderProps> = ({
  returnData,
  isWarehouse,
  isAccountant,
  isOwner,
  onOpenConfirmModal,
  onOpenRejectModal,
  onOpenAccountingModal,
  onPrint,
}) => {
  const navigate = useNavigate();
  const statusMeta = CUSTOMER_RETURN_STATUS_META[returnData.status];

  const canWarehouseConfirm =
    (isWarehouse || isOwner) && returnData.status === 'pending_confirmation';
  const canAccountantPost =
    (isAccountant || isOwner) &&
    returnData.status === 'received' &&
    !returnData.accountingPosted;

  return (
    <div className='w-full space-y-3 pb-2 border-b border-gray-200'>
      <Breadcrumb
        items={[
          {
            title: (
              <span
                className='cursor-pointer hover:text-brand-primary'
                onClick={() => navigate('/returns')}
              >
                Hàng Khách Trả
              </span>
            ),
          },
          {
            title: returnData.code,
          },
        ]}
      />

      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex items-center gap-3'>
          <Button
            icon={<LeftOutlined />}
            onClick={() => navigate('/returns')}
            className='flex! items-center! justify-center!'
          >
            Quay lại
          </Button>
          <div>
            <div className='flex items-center gap-3'>
              <Title level={4} className='mb-0! text-[#11025e]!'>
                Phiếu Trả Hàng {returnData.code}
              </Title>
              <Tag color={statusMeta.color} className='text-xs font-semibold px-2.5 py-0.5 rounded'>
                {statusMeta.label}
              </Tag>
              {returnData.accountingPosted && (
                <Tag color='success' icon={<CheckCircleOutlined />} className='text-xs font-medium'>
                  Đã hạch toán giảm DT
                </Tag>
              )}
            </div>
            <Text type='secondary' className='text-xs'>
              Tạo lúc {returnData.createdAt} bởi {returnData.createdBy} • Kho nhận:{' '}
              <span className='font-medium text-gray-800'>{returnData.warehouseName}</span>
            </Text>
          </div>
        </div>

        <div className='flex items-center gap-2'>
          <Button icon={<PrinterOutlined />} onClick={onPrint}>
            In phiếu
          </Button>

          {returnData.status === 'draft' && (
            <Button
              icon={<EditOutlined />}
              onClick={() => navigate(`/returns/create?edit=${returnData.id}`)}
            >
              Sửa phiếu
            </Button>
          )}

          {canWarehouseConfirm && (
            <Space>
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={onOpenRejectModal}
              >
                Từ chối nhận
              </Button>
              <Button
                type='primary'
                className='bg-[#11025e]! border-[#11025e]!'
                icon={<CheckCircleOutlined />}
                onClick={onOpenConfirmModal}
              >
                Xác nhận nhận lại
              </Button>
            </Space>
          )}

          {canAccountantPost && (
            <Button
              type='primary'
              className='bg-[#11025e]! border-[#11025e]!'
              icon={<AccountBookOutlined />}
              onClick={onOpenAccountingModal}
            >
              Hạch toán giảm doanh thu
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

