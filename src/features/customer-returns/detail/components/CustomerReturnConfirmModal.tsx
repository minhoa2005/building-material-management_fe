import React from 'react';
import { Alert, Button, Input, Modal, Table, Tag } from '@shared/ui';
import {
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  CUSTOMER_RETURN_CONDITION_LABELS,
  PROPOSED_HANDLING_LABELS,
  type CustomerReturn,
  type CustomerReturnLineItem,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

export interface CustomerReturnConfirmModalProps {
  open: boolean;
  returnData: CustomerReturn;
  draftItems: CustomerReturnLineItem[];
  warehouseGeneralNotes: string;
  onGeneralNotesChange: (notes: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const CustomerReturnConfirmModal: React.FC<CustomerReturnConfirmModalProps> = React.memo(({
  open,
  returnData,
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
      title: 'Hướng xử lý cuối',
      key: 'handling',
      render: (_: unknown, record: CustomerReturnLineItem) => {
        const handling = record.finalHandling || record.proposedHandling;
        const color =
          handling === 'restock'
            ? 'green'
            : handling === 'scrap'
            ? 'red'
            : 'orange';
        return (
          <Tag color={color} className='text-xs'>
            {PROPOSED_HANDLING_LABELS[handling]}
          </Tag>
        );
      },
    },
    {
      title: 'Vị trí cất',
      key: 'location',
      render: (_: unknown, record: CustomerReturnLineItem) => (
        <span className='text-xs font-medium text-gray-800'>
          {record.locationName || 'Chưa chọn'}
        </span>
      ),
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
          <span>Xác Nhận Nhập Hàng Khách Trả Vào Kho</span>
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
          Xác nhận tiếp nhận & Cập nhật tồn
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
            <span className='text-gray-500'>Tổng giá trị nhận:</span>{' '}
            <strong className='text-[#11025e]'>{formatCurrency(totalRecAmount)}</strong>
          </div>
        </div>

        {discrepancies.length > 0 && (
          <Alert
            type='warning'
            showIcon
            icon={<WarningOutlined />}
            message='Cảnh báo chênh lệch số lượng thực nhận'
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

        <div className='text-xs text-gray-600'>
          Sau khi xác nhận:
          <ul className='list-disc pl-4 space-y-1 mt-1 text-gray-700'>
            <li>Gạch nguyên vẹn (Nhập lại khả dụng) sẽ được cộng vào đúng lô gạch ban đầu.</li>
            <li>Gạch hư hỏng sẽ được ghi nhận vào kho hàng lỗi tại vị trí chỉ định.</li>
            <li>Hệ thống tự động ghi vết biến động kho loại <strong>Khách trả</strong>.</li>
            <li>Trạng thái phiếu sẽ chuyển sang <strong>Đã nhận lại</strong> để Kế toán hạch toán giảm doanh thu.</li>
          </ul>
        </div>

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
            Ghi chú chung của Thủ kho:
          </span>
          <Input.TextArea
            rows={2}
            value={warehouseGeneralNotes}
            onChange={(e) => onGeneralNotesChange(e.target.value)}
            placeholder='Nhập ghi chú thêm khi tiếp nhận hàng...'
            className='text-xs'
          />
        </div>
      </div>
    </Modal>
  );
});

