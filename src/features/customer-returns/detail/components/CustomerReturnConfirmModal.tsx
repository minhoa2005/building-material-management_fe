import React from 'react';
import { Alert, Button, Input, Modal, Table, Tag } from '@shared/ui';
import {
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  CUSTOMER_RETURN_CONDITION_LABELS,
  type CustomerReturn,
  type CustomerReturnLineItem,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

type CustomerReturnDecisionMode = 'inspection' | 'acceptance' | 'exception';

export interface CustomerReturnConfirmModalProps {
  open: boolean;
  returnData: CustomerReturn;
  mode: CustomerReturnDecisionMode;
  draftItems: CustomerReturnLineItem[];
  warehouseGeneralNotes: string;
  onGeneralNotesChange: (notes: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const CustomerReturnConfirmModal: React.FC<CustomerReturnConfirmModalProps> = React.memo(({
  open,
  returnData,
  mode,
  draftItems,
  warehouseGeneralNotes,
  onGeneralNotesChange,
  onCancel,
  onConfirm,
}) => {
  const totalRecAmount = draftItems.reduce(
    (acc, it) => acc + (it.actualTotalAmount ?? it.totalAmount ?? 0),
    0,
  );

  const discrepancies = draftItems.filter((it) => (it.differenceBoxes || 0) < 0);

  const columns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      render: (_: unknown, record: CustomerReturnLineItem) => (
        <div>
          <div className='font-semibold text-xs'>{record.productName}</div>
          <div className='text-[11px] text-gray-500 font-mono'>{record.productSku}</div>
        </div>
      ),
    },
    {
      title: 'SL Thực nhận',
      key: 'qty',
      render: (_: unknown, record: CustomerReturnLineItem) => (
        <div className='text-xs'>
          <span className='font-bold text-gray-900'>
            {record.totalReceivedBoxes} hộp
          </span>{' '}
          ({record.totalReceivedSqm} m²)
          {record.differenceBoxes && record.differenceBoxes < 0 ? (
            <div className='text-[10px] text-red-600 font-medium'>
              Thiếu {Math.abs(record.differenceBoxes)} hộp so với Sales
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Tình trạng thực tế',
      key: 'condition',
      render: (_: unknown, record: CustomerReturnLineItem) => (
        <span className='text-xs'>
          {CUSTOMER_RETURN_CONDITION_LABELS[record.actualCondition || record.condition]}
        </span>
      ),
    },
    {
      title: 'Đánh giá D6',
      key: 'eligibility',
      render: (_: unknown, record: CustomerReturnLineItem) => {
        const status = record.eligibilityStatus || 'PENDING';
        const color = status === 'CASE_REVIEW' ? 'blue' : status === 'INELIGIBLE' ? 'red' : 'orange';
        return (
          <div className='space-y-1'>
            <Tag color={color} className='text-xs'>{status}</Tag>
            <div className='text-[11px] text-gray-600'>{record.assessmentReason || 'Chưa có lý do kiểm tra'}</div>
          </div>
        );
      },
    },
    {
      title: 'Thành tiền',
      key: 'amount',
      align: 'right' as const,
      render: (_: unknown, record: CustomerReturnLineItem) => (
        <span className='text-xs font-bold'>
          {formatCurrency(record.actualTotalAmount)}
        </span>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={
        <div className='flex items-center gap-2 text-base font-bold text-[#11025e]'>
          <CheckCircleOutlined className='text-green-600' />
          <span>{mode === 'inspection'
            ? 'Ghi Nhận Kiểm Tra Hàng Khách Trả'
            : mode === 'exception'
              ? 'Phê Duyệt Ngoại Lệ Trả Hàng'
              : 'Quyết Định Chấp Nhận Trả Hàng'}</span>
        </div>
      }
      width={780}
      footer={[
        <Button key='cancel' onClick={onCancel}>
          Hủy bỏ
        </Button>,
        <Button
          key='submit'
          type='primary'
          className='bg-[#11025e]! border-[#11025e]!'
          icon={<CheckCircleOutlined />}
          onClick={onConfirm}
        >
          {mode === 'inspection' ? 'Ghi nhận kiểm tra' : mode === 'exception' ? 'Phê duyệt ngoại lệ' : 'Chấp nhận trả hàng'}
        </Button>,
      ]}
    >
      <div className='space-y-4 py-2'>
        <div className='bg-gray-50 p-3 rounded-lg border border-gray-200 grid grid-cols-2 gap-2 text-xs'>
          <div>
            <span className='text-gray-500'>Mã phiếu:</span>{' '}
            <strong className='text-gray-900'>{returnData.code}</strong>
          </div>
          <div>
            <span className='text-gray-500'>Kho tiếp nhận:</span>{' '}
            <strong className='text-gray-900'>{returnData.warehouseName}</strong>
          </div>
          <div>
            <span className='text-gray-500'>Khách hàng:</span>{' '}
            <strong className='text-gray-900'>{returnData.customerName}</strong>
          </div>
          <div>
            <span className='text-gray-500'>Giá trị hàng thực nhận (tham khảo):</span>{' '}
            <strong className='text-[#11025e]'>{formatCurrency(totalRecAmount)}</strong>
          </div>
        </div>

        {mode === 'inspection' && discrepancies.length > 0 && (
          <Alert
            type='warning'
            showIcon
            icon={<WarningOutlined />}
            title='Cảnh báo chênh lệch số lượng thực nhận'
            description={
              <ul className='list-disc pl-4 text-xs space-y-1 mt-1'>
                {discrepancies.map((it) => (
                  <li key={it.id}>
                    <strong>{it.productName}</strong>: Sales ghi {it.totalReturnBoxes} hộp, thực nhận{' '}
                    {it.totalReceivedBoxes} hộp (thiếu {Math.abs(it.differenceBoxes || 0)} hộp).
                  </li>
                ))}
              </ul>
            }
          />
        )}

        <Alert
          type={mode === 'exception' ? 'warning' : 'info'}
          showIcon
          title={mode === 'inspection'
            ? 'Kiểm tra và lưu giữ thuộc quyền sở hữu của khách hàng'
            : mode === 'exception'
              ? 'Ngoại lệ không bỏ qua điều kiện D6'
              : 'Chấp nhận yêu cầu chưa ghi tăng tồn kho cửa hàng'}
          description={mode === 'inspection'
            ? 'Bước này chỉ ghi nhận số lượng, tình trạng và đánh giá. Hàng nhận giữ vẫn thuộc khách hàng; tồn cửa hàng và kế toán chưa thay đổi.'
            : mode === 'exception'
              ? 'Chỉ có thể phê duyệt khi dòng hàng đủ điều kiện xem xét D6. Owner phải khác người tạo yêu cầu; bước nhập kho được xử lý riêng.'
              : 'Quyết định Sales ghi nhận tính hợp lệ của yêu cầu. Việc nhập kho được thực hiện bằng chứng từ riêng sau đó.'}
        />

        <div className='border rounded overflow-hidden'>
          <Table
            dataSource={draftItems}
            columns={columns}
            rowKey='id'
            pagination={false}
            size='small'
          />
        </div>

        <div>
          <span className='text-xs font-semibold text-gray-700 block mb-1'>
            {mode === 'inspection' ? 'Ghi chú kiểm tra:' : 'Lý do quyết định (bắt buộc):'}
          </span>
          <Input.TextArea
            rows={2}
            value={warehouseGeneralNotes}
            onChange={(e) => onGeneralNotesChange(e.target.value)}
            placeholder={mode === 'inspection' ? 'Nhập ghi chú kiểm tra...' : 'Nêu căn cứ chấp nhận hoặc phê duyệt ngoại lệ...'}
            className='text-xs'
          />
        </div>
      </div>
    </Modal>
  );
});

