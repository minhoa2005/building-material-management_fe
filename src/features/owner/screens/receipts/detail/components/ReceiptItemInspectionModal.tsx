import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Tag,
  Typography,
} from '@shared/ui';
import type { GoodsReceiptItem } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptItemInspectionModalProps {
  open: boolean;
  item: GoodsReceiptItem | null;
  onClose: () => void;
  onSave: (updatedItem: GoodsReceiptItem) => void;
}

export const ReceiptItemInspectionModal: React.FC<
  ReceiptItemInspectionModalProps
> = ({ open, item, onClose, onSave }) => {
  const [form] = Form.useForm();
  const [receivedBoxes, setReceivedBoxes] = useState<number>(0);
  const [acceptedBoxes, setAcceptedBoxes] = useState<number>(0);

  useEffect(() => {
    if (item && open) {
      setReceivedBoxes(item.receivedBoxes);
      setAcceptedBoxes(item.acceptedBoxes);
      form.setFieldsValue({
        receivedBoxes: item.receivedBoxes,
        lotNumber: item.lotNumber,
        tone: item.tone,
        calibre: item.calibre,
        subgrade: item.subgrade,
        acceptedBoxes: item.acceptedBoxes,
        locationCode: item.locationCode || 'K1-A-01-01',
        defectiveBoxes: item.defectiveBoxes,
        defectiveType: item.defectiveType || 'chipped_edges',
        defectiveLocationCode: item.defectiveLocationCode || 'K1-ISO-01',
        discrepancyReason: item.discrepancyReason || '',
        notes: item.notes || '',
      });
    }
  }, [item, open, form]);

  if (!item) return null;

  const sqmPerBox = item.sqmPerBox;
  const defectiveBoxes = Math.max(0, receivedBoxes - acceptedBoxes);
  const receivedSqm = Number((receivedBoxes * sqmPerBox).toFixed(2));
  const acceptedSqm = Number((acceptedBoxes * sqmPerBox).toFixed(2));
  const defectiveSqm = Number((defectiveBoxes * sqmPerBox).toFixed(2));
  const orderedBoxes = item.orderedBoxes;
  const boxDiff = receivedBoxes - orderedBoxes;

  const handleFinish = (values: any) => {
    const isDefective = defectiveBoxes > 0;
    const isDiscrepant = boxDiff !== 0;

    let inspectionStatus: 'passed' | 'partial' | 'failed' = 'passed';
    if (acceptedBoxes === 0 && receivedBoxes > 0) {
      inspectionStatus = 'failed';
    } else if (defectiveBoxes > 0) {
      inspectionStatus = 'partial';
    }

    const updatedItem: GoodsReceiptItem = {
      ...item,
      receivedBoxes,
      receivedSqm,
      lotNumber: values.lotNumber,
      tone: values.tone,
      calibre: values.calibre,
      subgrade: values.subgrade,
      acceptedBoxes,
      acceptedSqm,
      locationCode: values.locationCode,
      defectiveBoxes,
      defectiveSqm,
      defectiveType: isDefective ? values.defectiveType : undefined,
      defectiveLocationCode: isDefective ? values.defectiveLocationCode : undefined,
      discrepancyType:
        boxDiff > 0 ? 'over' : boxDiff < 0 ? 'under' : isDefective ? 'defect' : 'none',
      discrepancyQuantity: Math.abs(boxDiff),
      discrepancyReason: isDiscrepant ? values.discrepancyReason : undefined,
      inspectionStatus,
      notes: values.notes,
    };

    onSave(updatedItem);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={
        <div className='flex items-center gap-2 border-b border-slate-100 pb-3'>
          <span className='font-bold text-slate-800 text-lg'>
            Kiểm tra KCS & Xếp dỡ lô hàng
          </span>
          <Tag color='purple'>{item.productCode}</Tag>
        </div>
      }
      onCancel={onClose}
      width={720}
      footer={[
        <Button key='cancel' onClick={onClose}>
          Đóng
        </Button>,
        <Button key='submit' type='primary' onClick={() => form.submit()}>
          Lưu kết quả kiểm hàng
        </Button>,
      ]}
      destroyOnClose
    >
      <div className='py-2 space-y-4'>
        {/* Product Summary Header */}
        <div className='p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap justify-between items-center text-sm'>
          <div>
            <div className='font-semibold text-slate-800'>{item.productName}</div>
            <div className='text-xs text-slate-500 mt-0.5'>
              Đơn vị: Hộp ({sqmPerBox} m²/hộp) | Đơn giá:{' '}
              {item.unitPrice.toLocaleString('vi-VN')} đ
            </div>
          </div>
          <div className='text-right'>
            <div className='text-xs text-slate-500'>Số lượng đặt theo PO:</div>
            <div className='font-bold text-slate-800 text-base'>
              {orderedBoxes.toLocaleString('vi-VN')} hộp{' '}
              <span className='text-xs font-normal text-slate-500'>
                ({item.orderedSqm} m²)
              </span>
            </div>
          </div>
        </div>

        {boxDiff !== 0 && (
          <Alert
            type={boxDiff > 0 ? 'info' : 'warning'}
            showIcon
            message={
              <span>
                Phát hiện chênh lệch với Đơn đặt hàng (PO):{' '}
                <strong>
                  {boxDiff > 0 ? `Thừa +${boxDiff}` : `Thiếu ${boxDiff}`} hộp
                </strong>
                . Vui lòng ghi rõ lý do bên dưới để báo cáo chủ cửa hàng.
              </span>
            }
          />
        )}

        <Form form={form} layout='vertical' onFinish={handleFinish}>
          {/* Section 1: Thống kê số lượng thực nhận */}
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <Form.Item
              label='Số lượng thực nhận tại kho (hộp)'
              name='receivedBoxes'
              rules={[{ required: true, message: 'Vui lòng nhập số hộp thực nhận' }]}
            >
              <Input
                type='number'
                min={0}
                value={receivedBoxes}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setReceivedBoxes(val);
                  if (acceptedBoxes > val) {
                    setAcceptedBoxes(val);
                  }
                }}
              />
            </Form.Item>

            <div>
              <label className='block text-xs font-medium text-slate-600 mb-2'>
                Quy đổi diện tích thực nhận
              </label>
              <div className='p-2 bg-slate-100 rounded text-sm font-semibold text-slate-700'>
                {receivedSqm.toLocaleString('vi-VN')} m²
              </div>
            </div>
          </div>

          {/* Section 2: Lot & Quality Parameters */}
          <div className='p-4 bg-indigo-50/50 rounded-lg border border-indigo-100 space-y-3'>
            <div className='text-xs font-bold text-indigo-900 uppercase tracking-wider'>
              Thông tin lô hàng & Đặc tính gạch (Đảm bảo đồng nhất màu sắc)
            </div>
            <div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
              <Form.Item
                label='Mã số lô (Lot)'
                name='lotNumber'
                rules={[{ required: true, message: 'Bắt buộc nhập số lô' }]}
                className='mb-0'
              >
                <Input placeholder='VD: LOT-2026-04' />
              </Form.Item>

              <Form.Item
                label='Tone màu'
                name='tone'
                rules={[{ required: true, message: 'Nhập tone' }]}
                className='mb-0'
              >
                <Input placeholder='VD: 12A, 14B' />
              </Form.Item>

              <Form.Item
                label='Calibre (Kích thước)'
                name='calibre'
                rules={[{ required: true, message: 'Nhập calibre' }]}
                className='mb-0'
              >
                <Input placeholder='VD: 01, 02' />
              </Form.Item>

              <Form.Item
                label='Phân hạng'
                name='subgrade'
                rules={[{ required: true }]}
                className='mb-0'
              >
                <Select
                  options={[
                    { label: 'Loại 1 (A1)', value: 'A1' },
                    { label: 'Loại 2 (A2)', value: 'A2' },
                    { label: 'Loại 3 (A3)', value: 'A3' },
                  ]}
                />
              </Form.Item>
            </div>
          </div>

          {/* Section 3: Phân loại Hàng đạt vs Hàng lỗi */}
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-4'>
            <div className='p-4 bg-emerald-50/50 rounded-lg border border-emerald-100 space-y-3'>
              <div className='text-xs font-bold text-emerald-900 uppercase tracking-wider'>
                Hàng đạt chuẩn chất lượng
              </div>

              <Form.Item
                label='Số hộp đạt chuẩn'
                name='acceptedBoxes'
                rules={[{ required: true }]}
                className='mb-2'
              >
                <Input
                  type='number'
                  min={0}
                  max={receivedBoxes}
                  value={acceptedBoxes}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setAcceptedBoxes(Math.min(val, receivedBoxes));
                  }}
                />
              </Form.Item>

              <div className='text-xs text-emerald-800 font-medium'>
                Diện tích đạt: {acceptedSqm.toLocaleString('vi-VN')} m²
              </div>

              <Form.Item
                label='Vị trí lưu kho chính thức'
                name='locationCode'
                rules={[{ required: true, message: 'Chọn vị trí kho' }]}
                className='mb-0'
              >
                <Select
                  options={[
                    { label: 'K1-A-01-01 (Khu A - Kệ 01)', value: 'K1-A-01-01' },
                    { label: 'K1-A-01-02 (Khu A - Kệ 02)', value: 'K1-A-01-02' },
                    { label: 'K1-A-02-01 (Khu A - Kệ 03)', value: 'K1-A-02-01' },
                    { label: 'K1-B-01-01 (Khu B - Kệ 01)', value: 'K1-B-01-01' },
                  ]}
                />
              </Form.Item>
            </div>

            <div className='p-4 bg-rose-50/50 rounded-lg border border-rose-100 space-y-3'>
              <div className='text-xs font-bold text-rose-900 uppercase tracking-wider flex items-center justify-between'>
                <span>Hàng lỗi / Cách ly</span>
                <span className='font-bold text-rose-700'>
                  {defectiveBoxes} hộp ({defectiveSqm} m²)
                </span>
              </div>

              {defectiveBoxes > 0 ? (
                <>
                  <Form.Item
                    label='Dạng lỗi phát hiện'
                    name='defectiveType'
                    className='mb-2'
                  >
                    <Select
                      options={[
                        { label: 'Sứt mẻ cạnh', value: 'chipped_edges' },
                        { label: 'Vỡ góc gạch', value: 'broken_corner' },
                        { label: 'Nứt nẻ xương gạch', value: 'cracked' },
                        { label: 'Lệch tone so với mẫu', value: 'color_variation' },
                        { label: 'Hư hỏng bao bì', value: 'packaging_damage' },
                      ]}
                    />
                  </Form.Item>

                  <Form.Item
                    label='Khu vực cất cách ly'
                    name='defectiveLocationCode'
                    className='mb-0'
                  >
                    <Select
                      options={[
                        { label: 'K1-ISO-01 (Kho cách ly 1)', value: 'K1-ISO-01' },
                        { label: 'K1-ISO-02 (Khu vực hoàn trả)', value: 'K1-ISO-02' },
                      ]}
                    />
                  </Form.Item>
                </>
              ) : (
                <div className='text-xs text-slate-500 py-6 text-center italic'>
                  Không có hàng lỗi. 100% số lượng thực nhận đạt chuẩn nhập kho.
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Chênh lệch & Ghi chú */}
          {boxDiff !== 0 && (
            <Form.Item
              label='Lý do chênh lệch so với PO'
              name='discrepancyReason'
              rules={[{ required: true, message: 'Vui lòng giải trình lý do chênh lệch' }]}
              className='mt-4 mb-2'
            >
              <Input.TextArea
                rows={2}
                placeholder='VD: Nhà máy giao thiếu 20 hộp theo biên bản vận tải...'
              />
            </Form.Item>
          )}

          <Form.Item label='Ghi chú thêm của KCS' name='notes' className='mt-2 mb-0'>
            <Input.TextArea
              rows={2}
              placeholder='Ghi chú tình trạng pallet, bao bì, niêm phong...'
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};
