import type { FC } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarOutlined,
  EnvironmentOutlined,
  FileImageOutlined,
  LinkOutlined,
  PhoneOutlined,
  ShopOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card, Image, Tag, Typography } from '@shared/ui';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  type CustomerReturn,
} from '@features/customer-returns/customerReturnTypes';

const { Text } = Typography;

export interface CustomerReturnInfoCardProps {
  returnData: CustomerReturn;
}

export const CustomerReturnInfoCard: FC<CustomerReturnInfoCardProps> = ({ returnData }) => {
  return (
    <div className='w-full grid grid-cols-1 lg:grid-cols-3 gap-6'>
      {/* Cột 1: Thông tin khách hàng & Yêu cầu xuất gốc */}
      <Card
        className='border border-gray-200 shadow-sm rounded-lg bg-white'
        title={
          <div className='flex items-center gap-2 text-sm font-semibold text-[#11025e]'>
            <UserOutlined />
            <span>Thông Tin Khách Hàng & Nguồn Gốc</span>
          </div>
        }
      >
        <div className='space-y-3 text-sm'>
          <div>
            <Text type='secondary' className='text-xs block'>Khách hàng:</Text>
            <Text strong className='text-gray-900'>{returnData.customerName}</Text>
          </div>

          <div className='flex items-center gap-2 text-gray-700'>
            <PhoneOutlined className='text-gray-400' />
            <span>{returnData.customerPhone || 'Chưa có SĐT'}</span>
          </div>

          <div className='flex items-start gap-2 text-gray-700'>
            <EnvironmentOutlined className='text-gray-400 mt-1 shrink-0' />
            <span className='text-xs text-gray-600'>{returnData.customerAddress || 'Chưa có địa chỉ'}</span>
          </div>

          <div className='pt-2 border-t border-gray-100'>
            <Text type='secondary' className='text-xs block mb-1'>Yêu cầu xuất kho gốc:</Text>
            <Link
              to={`/issue-requests/${returnData.sourceIssueRequestId}`}
              className='inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-800'
            >
              <LinkOutlined />
              <span>{returnData.sourceIssueRequestCode}</span>
            </Link>
            <div className='text-xs text-gray-500 mt-1 flex items-center gap-1'>
              <CalendarOutlined />
              <span>Ngày xuất: {returnData.sourceIssueDate}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Cột 2: Thông tin kho nhận & Lý do trả */}
      <Card
        className='border border-gray-200 shadow-sm rounded-lg bg-white'
        title={
          <div className='flex items-center gap-2 text-sm font-semibold text-[#11025e]'>
            <ShopOutlined />
            <span>Kho Nhận & Lý Do Trả</span>
          </div>
        }
      >
        <div className='space-y-3 text-sm'>
          <div>
            <Text type='secondary' className='text-xs block'>Kho tiếp nhận:</Text>
            <div className='flex items-center gap-1.5 text-gray-900 font-medium'>
              <ShopOutlined className='text-[#11025e]' />
              <span>{returnData.warehouseName}</span>
            </div>
          </div>

          <div>
            <Text type='secondary' className='text-xs block'>Ngày khách trả:</Text>
            <div className='flex items-center gap-1.5 text-gray-800'>
              <CalendarOutlined className='text-gray-400' />
              <span>{returnData.returnDate}</span>
            </div>
          </div>

          <div>
            <Text type='secondary' className='text-xs block mb-1'>Lý do trả chính:</Text>
            <Tag color='purple' className='font-medium text-xs'>
              {CUSTOMER_RETURN_REASON_LABELS[returnData.mainReason] || returnData.mainReason}
            </Tag>
          </div>

          <div>
            <Text type='secondary' className='text-xs block'>Ghi chú từ Sales:</Text>
            <Text className='text-xs text-gray-700 italic block bg-gray-50 p-2 rounded border border-gray-100 mt-1'>
              {returnData.notes || 'Không có ghi chú thêm.'}
            </Text>
          </div>

          {returnData.confirmedBy && (
            <div className='pt-2 border-t border-gray-100 text-xs'>
              <Text type='secondary' className='block'>Thủ kho tiếp nhận:</Text>
              <span className='font-medium text-gray-900'>{returnData.confirmedBy}</span>
              <span className='text-gray-500 block'>{returnData.confirmedAt}</span>
            </div>
          )}

          {returnData.rejectReason && (
            <div className='pt-2 border-t border-red-100 text-xs text-red-700 bg-red-50 p-2 rounded'>
              <Text strong className='text-red-800 block'>Lý do từ chối nhận:</Text>
              <span>{returnData.rejectReason}</span>
            </div>
          )}
        </div>
      </Card>

      {/* Cột 3: Hình ảnh hiện trạng gạch trả */}
      <Card
        className='border border-gray-200 shadow-sm rounded-lg bg-white'
        title={
          <div className='flex items-center gap-2 text-sm font-semibold text-[#11025e]'>
            <FileImageOutlined />
            <span>Ảnh Hiện Trạng Gạch ({returnData.photos?.length || 0})</span>
          </div>
        }
      >
        {returnData.photos && returnData.photos.length > 0 ? (
          <div className='space-y-2'>
            <div className='grid grid-cols-2 gap-2'>
              <Image.PreviewGroup>
                {returnData.photos.map((photoUrl, idx) => (
                  <div
                    key={idx}
                    className='relative rounded-md overflow-hidden border border-gray-200 aspect-video bg-gray-100 flex items-center justify-center'
                  >
                    <Image
                      src={photoUrl}
                      alt={`Hiện trạng gạch ${idx + 1}`}
                      className='w-full h-full object-cover'
                    />
                  </div>
                ))}
              </Image.PreviewGroup>
            </div>
            <Text type='secondary' className='text-[11px] block text-center'>
              Click vào ảnh để phóng to và xem toàn cảnh
            </Text>
          </div>
        ) : (
          <div className='py-8 text-center text-gray-400 space-y-2'>
            <FileImageOutlined className='text-3xl' />
            <Text type='secondary' className='text-xs block'>
              Không có hình ảnh hiện trạng đính kèm
            </Text>
          </div>
        )}
      </Card>
    </div>
  );
};

