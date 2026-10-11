import React from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Radio,
  Select,
  Table,
  Tag,
  Typography,
} from '@shared/ui';
import type { GoodsReceipt, GoodsReceiptItem } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptDiscrepancyModalProps {
  open: boolean;
  receipt: GoodsReceipt;
  onClose: () => void;
  onResolve: (resolution: {
    decision: 'accept_diff' | 'return_excess' | 'demand_backorder';
    notes: string;
  }) => void;
  isOwner?: boolean;
}

export const ReceiptDiscrepancyModal: React.FC<ReceiptDiscrepancyModalProps> = ({
  open,
  receipt,
  onClose,
  onResolve,
  isOwner = false,
}) => {
  const [form] = Form.useForm();

  // Find discrepant items
  const discrepantItems = receipt.items.filter(
    (item) => item.orderedBoxes !== item.receivedBoxes || item.defectiveBoxes > 0,
  );

  const totalOrdered = receipt.items.reduce((s, i) => s + i.orderedBoxes, 0);
  const totalReceived = receipt.items.reduce((s, i) => s + i.receivedBoxes, 0);
  const totalDefective = receipt.items.reduce((s, i) => s + i.defectiveBoxes, 0);
  const diffBoxes = totalReceived - totalOrdered;

  const handleFinish = (values: any) => {
    onResolve({
      decision: values.decision,
      notes: values.notes,
    });
    onClose();
  };

  const columns = [
    {
      title: 'Mặt hàng',
      key: 'product',
      render: (_: any, item: GoodsReceiptItem) => (
        <div>
          <div className='font-semibold text-slate-800 text-xs'>{item.productName}</div>
          <div className='text-xs text-slate-400'>{item.productCode}</div>
        </div>
      ),
    },
    {
      title: 'SL Đặt (PO)',
      key: 'ordered',
      align: 'right' as const,
      render: (_: any, item: GoodsReceiptItem) => (
        <span className='font-medium text-slate-700'>{item.orderedBoxes}</span>
      ),
    },
    {
      title: 'SL Thực nhận',
      key: 'received',
      align: 'right' as const,
      render: (_: any, item: GoodsReceiptItem) => (
        <span className='font-semibold text-slate-800'>{item.receivedBoxes}</span>
      ),
    },
    {
      title: 'Chênh lệch',
      key: 'diff',
      align: 'right' as const,
      render: (_: any, item: GoodsReceiptItem) => {
        const diff = item.receivedBoxes - item.orderedBoxes;
        if (diff === 0) return <span className='text-slate-400'>0</span>;
        return (
          <Tag color={diff > 0 ? 'blue' : 'orange'}>
            {diff > 0 ? `+${diff}` : `${diff}`} hộp
          </Tag>
        );
      },
    },
    {
      title: 'Hàng lỗi',
      key: 'defective',
      align: 'right' as const,
      render: (_: any, item: GoodsReceiptItem) => (
        item.defectiveBoxes > 0 ? (
          <Tag color='red'>{item.defectiveBoxes} hộp</Tag>
        ) : (
          <span className='text-slate-400'>0</span>
        )
      ),
    },
    {
      title: 'Lý do ghi nhận',
      key: 'reason',
      render: (_: any, item: GoodsReceiptItem) => (
        <span className='text-xs text-slate-600 italic'>
          {item.discrepancyReason || item.notes || 'Chưa ghi chú'}
        </span>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      title={
        <div className='flex items-center gap-2 border-b border-slate-100 pb-3'>
          <span className='font-bold text-slate-800 text-lg'>
            Biên bản xử lý chênh lệch số lượng & KCS
          </span>
          <Tag color='warning'>{receipt.receiptCode}</Tag>
        </div>
      }
      onCancel={onClose}
      width={780}
      footer={
        isOwner
          ? [
              <Button key='cancel' onClick={onClose}>
                Đóng
              </Button>,
              <Button
                key='submit'
                type='primary'
                className='bg-purple-900'
                onClick={() => form.submit()}
              >
                Xác nhận phê duyệt phương án xử lý
              </Button>,
            ]
          : [
              <Button key='close' onClick={onClose}>
                Đóng
              </Button>,
            ]
      }
      destroyOnClose
    >
      <div className='py-2 space-y-4'>
        <Alert
          type='warning'
          showIcon
          message='Tổng hợp chênh lệch thực tế'
          description={
            <div className='text-xs space-y-1 mt-1'>
              <div>
                - Đặt mua:{' '}
                <strong>{totalOrdered.toLocaleString('vi-VN')} hộp</strong> | Thực nhận:{' '}
                <strong>{totalReceived.toLocaleString('vi-VN')} hộp</strong> ({diffBoxes >= 0 ? `+${diffBoxes}` : diffBoxes} hộp so với PO).
              </div>
              {totalDefective > 0 && (
                <div>
                  - Hàng phát hiện lỗi khi kiểm tra:{' '}
                  <strong className='text-rose-600'>
                    {totalDefective.toLocaleString('vi-VN')} hộp
                  </strong>
                  .
                </div>
              )}
            </div>
          }
        />

        <div className='border border-slate-200 rounded-lg overflow-hidden'>
          <Table
            dataSource={discrepantItems}
            columns={columns}
            rowKey='id'
            pagination={false}
            size='small'
          />
        </div>

        {isOwner ? (
          <Form
            form={form}
            layout='vertical'
            initialValues={{ decision: 'accept_diff' }}
            onFinish={handleFinish}
          >
            <Form.Item
              label='Phương án giải quyết (Chủ cửa hàng quyết định)'
              name='decision'
              rules={[{ required: true }]}
            >
              <Radio.Group className='flex flex-col gap-2'>
                <Radio value='accept_diff'>
                  <span className='font-semibold text-slate-800'>
                    Chấp nhận số lượng thực nhận
                  </span>
                  <p className='text-xs text-slate-500 m-0'>
                    Kế toán sẽ căn cứ số lượng thực tế để đối soát công nợ và thanh toán hóa đơn cho NCC.
                  </p>
                </Radio>
                <Radio value='return_excess'>
                  <span className='font-semibold text-slate-800'>
                    Yêu cầu trả lại hàng thừa / hàng lỗi
                  </span>
                  <p className='text-xs text-slate-500 m-0'>
                    Lập phiếu xuất trả NCC đối với số lượng thừa hoặc hàng hư hỏng.
                  </p>
                </Radio>
                <Radio value='demand_backorder'>
                  <span className='font-semibold text-slate-800'>
                    Yêu cầu NCC giao bù số lượng thiếu trong đợt sau
                  </span>
                  <p className='text-xs text-slate-500 m-0'>
                    Giữ nguyên PO và lập phiếu nhập bổ sung khi NCC giao đợt tiếp theo.
                  </p>
                </Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item
              label='Chỉ đạo & Ghi chú của Chủ cửa hàng'
              name='notes'
              rules={[{ required: true, message: 'Vui lòng nhập ý kiến chỉ đạo' }]}
            >
              <Input.TextArea
                rows={3}
                placeholder='Nhập biên bản thỏa thuận với NCC hoặc chỉ đạo kho & kế toán...'
              />
            </Form.Item>
          </Form>
        ) : (
          <div className='p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600'>
            ⚠️ Chỉ tài khoản <strong>Chủ cửa hàng (Store Owner)</strong> mới có quyền phê duyệt
            chính thức phương án giải quyết chênh lệch và cập nhật công nợ nhà cung cấp.
          </div>
        )}
      </div>
    </Modal>
  );
};
