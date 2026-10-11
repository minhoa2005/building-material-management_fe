import React, { useState, useEffect } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Tag,
  Typography,
} from '@shared/ui';
import type { GoodsReceipt, GoodsReceiptItem } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptInspectionModalProps {
  open: boolean;
  receipt: GoodsReceipt;
  selectedItem?: GoodsReceiptItem | null;
  onClose: () => void;
  onSave: (itemId: string, inspectionData: {
    sampleBoxes: number;
    defectiveBoxes: number;
    defectType?: string;
    actualTone?: string;
    actualCalibre?: string;
    inspectionPassed: boolean;
    notes?: string;
  }) => void;
}

const DEFECT_TYPES = [
  { label: 'Bể vỡ, sứt góc cạnh do vận chuyển', value: 'chipped_broken' },
  { label: 'Lệch màu / sai tone so với lô yêu cầu', value: 'wrong_tone' },
  { label: 'Sai kích thước / sai calibre chuẩn', value: 'wrong_calibre' },
  { label: 'Lỗi men, bọt khí, chấm kim bề mặt', value: 'surface_defect' },
  { label: 'Cong vênh vượt mức cho phép', value: 'warped' },
  { label: 'Bao bì rách nát, ướt nước, mất nhãn', value: 'damaged_packaging' },
];

export const ReceiptInspectionModal: React.FC<ReceiptInspectionModalProps> = ({
  open,
  receipt,
  selectedItem,
  onClose,
  onSave,
}) => {
  const [form] = Form.useForm();
  const [currentItemId, setCurrentItemId] = useState<string>('');

  useEffect(() => {
    if (open) {
      const activeItem = selectedItem || receipt.items[0];
      if (activeItem) {
        setCurrentItemId(activeItem.id);
        form.setFieldsValue({
          itemId: activeItem.id,
          sampleBoxes: Math.min(activeItem.receivedBoxes || activeItem.orderedBoxes, 20),
          defectiveBoxes: activeItem.defectiveBoxes || 0,
          defectType: 'chipped_broken',
          actualTone: activeItem.lotTone || '',
          actualCalibre: activeItem.lotCalibre || '',
          inspectionPassed: activeItem.defectiveBoxes === 0,
          notes: activeItem.inspectionNotes || '',
        });
      }
    }
  }, [open, selectedItem, receipt, form]);

  const activeItem = receipt.items.find((i) => i.id === currentItemId) || receipt.items[0];

  const handleItemChange = (itemId: string) => {
    setCurrentItemId(itemId);
    const item = receipt.items.find((i) => i.id === itemId);
    if (item) {
      form.setFieldsValue({
        itemId: item.id,
        sampleBoxes: Math.min(item.receivedBoxes || item.orderedBoxes, 20),
        defectiveBoxes: item.defectiveBoxes || 0,
        actualTone: item.lotTone || '',
        actualCalibre: item.lotCalibre || '',
        inspectionPassed: item.defectiveBoxes === 0,
        notes: item.inspectionNotes || '',
      });
    }
  };

  const handleFinish = (values: any) => {
    onSave(values.itemId, {
      sampleBoxes: values.sampleBoxes,
      defectiveBoxes: values.defectiveBoxes,
      defectType: values.defectType,
      actualTone: values.actualTone,
      actualCalibre: values.actualCalibre,
      inspectionPassed: values.inspectionPassed,
      notes: values.notes,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      title={
        <div className='flex items-center gap-2 border-b border-slate-100 pb-3'>
          <span className='font-bold text-slate-800 text-lg'>
            Kiểm tra chất lượng gạch men (KCS Nhập kho)
          </span>
          <Tag color='processing'>{receipt.receiptCode}</Tag>
        </div>
      }
      onCancel={onClose}
      width={680}
      footer={[
        <Button key='cancel' onClick={onClose}>
          Hủy bỏ
        </Button>,
        <Button
          key='submit'
          type='primary'
          className='bg-purple-900'
          onClick={() => form.submit()}
        >
          Lưu kết quả kiểm tra
        </Button>,
      ]}
      destroyOnClose
    >
      <div className='py-2 space-y-4'>
        <Alert
          type='info'
          showIcon
          message='Quy trình kiểm tra KCS gạch ốp lát'
          description='Kiểm tra mẫu ngẫu nhiên (tối thiểu 5-10% số lượng giao). Đối chiếu mã số lô (Lot), Tone màu, và Calibre thực tế trên thùng carton so với chứng từ nhà máy để tránh trộn lẫn sai lệch.'
        />

        <Form form={form} layout='vertical' onFinish={handleFinish}>
          <Form.Item label='Chọn mặt hàng kiểm định' name='itemId' rules={[{ required: true }]}>
            <Select
              options={receipt.items.map((i) => ({
                label: `${i.productName} (${i.productCode}) - Lô: ${i.lotNumber || 'N/A'} - SL: ${i.receivedBoxes} hộp`,
                value: i.id,
              }))}
              onChange={handleItemChange}
            />
          </Form.Item>

          {activeItem && (
            <div className='p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4'>
              <div>
                <span className='text-slate-400 block'>Quy cách:</span>
                <span className='font-medium text-slate-700'>{activeItem.packingSpec || '1.44 m²/hộp'}</span>
              </div>
              <div>
                <span className='text-slate-400 block'>Lô hàng:</span>
                <span className='font-medium text-slate-700'>{activeItem.lotNumber || 'Chưa gán'}</span>
              </div>
              <div>
                <span className='text-slate-400 block'>Tone / Calibre:</span>
                <span className='font-medium text-slate-700'>{activeItem.lotTone || '-'} / {activeItem.lotCalibre || '-'}</span>
              </div>
              <div>
                <span className='text-slate-400 block'>Phân loại:</span>
                <Tag color='purple'>{activeItem.grade}</Tag>
              </div>
            </div>
          )}

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <Form.Item
              label='Số hộp kiểm tra mẫu'
              name='sampleBoxes'
              rules={[{ required: true, message: 'Nhập số hộp kiểm tra' }]}
            >
              <InputNumber className='w-full' min={1} max={activeItem?.receivedBoxes || 1000} />
            </Form.Item>

            <Form.Item
              label='Số hộp bị lỗi / nứt vỡ'
              name='defectiveBoxes'
              rules={[{ required: true, message: 'Nhập số hộp lỗi' }]}
            >
              <InputNumber
                className='w-full'
                min={0}
                max={activeItem?.receivedBoxes || 1000}
                onChange={(val) => {
                  form.setFieldValue('inspectionPassed', Number(val) === 0);
                }}
              />
            </Form.Item>
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <Form.Item label='Tone màu thực tế trên thùng' name='actualTone'>
              <Input placeholder='VD: T01, T02...' />
            </Form.Item>

            <Form.Item label='Calibre kích thước thực tế' name='actualCalibre'>
              <Input placeholder='VD: C01, C02...' />
            </Form.Item>
          </div>

          <Form.Item label='Dạng lỗi phát hiện (nếu có)' name='defectType'>
            <Select options={DEFECT_TYPES} allowClear placeholder='Chọn phân loại lỗi' />
          </Form.Item>

          <Form.Item
            label='Đánh giá kết quả kiểm tra chất lượng'
            name='inspectionPassed'
            rules={[{ required: true }]}
          >
            <Radio.Group>
              <Radio value={true}>
                <span className='text-emerald-700 font-medium'>Đạt chuẩn chất lượng nhập kho</span>
              </Radio>
              <Radio value={false}>
                <span className='text-rose-600 font-medium'>Không đạt chuẩn / Phát hiện lỗi</span>
              </Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item label='Ghi chú kiểm tra chi tiết' name='notes'>
            <Input.TextArea
              rows={3}
              placeholder='Ghi lại tình trạng gạch, tỷ lệ bể vỡ thực tế, mã tem niêm phong...'
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};
