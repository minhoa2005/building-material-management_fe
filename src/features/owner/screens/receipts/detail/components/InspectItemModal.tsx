import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Tag,
  Typography,
} from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  DefectAction,
  DefectType,
  GoodsReceiptItem,
} from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface InspectItemModalProps {
  visible: boolean;
  item: GoodsReceiptItem | null;
  warehouseId: string;
  onClose: () => void;
  onSave: (updatedItem: GoodsReceiptItem) => void;
}

const DEFECT_TYPE_OPTIONS: { label: string; value: DefectType }[] = [
  { label: 'Sứt mẻ cạnh/góc', value: 'chipped_edges' },
  { label: 'Nứt chân chim', value: 'cracked' },
  { label: 'Gãy vỡ tấm gạch', value: 'broken_corner' },
  { label: 'Lệch tone màu/loang men', value: 'color_variation' },
  { label: 'Bao bì rách, ẩm ướt', value: 'packaging_damaged' },
  { label: 'Sai quy cách/kích thước', value: 'wrong_specification' },
  { label: 'Lỗi khác', value: 'other' },
];

const DEFECT_ACTION_OPTIONS: { label: string; value: DefectAction }[] = [
  { label: 'Nhập vào kho cách ly', value: 'quarantine_zone' },
  { label: 'Từ chối & Trả lại NCC', value: 'return_to_supplier' },
  { label: 'Huỷ bỏ tại chỗ', value: 'destroy' },
];

export const InspectItemModal: React.FC<InspectItemModalProps> = ({
  visible,
  item,
  warehouseId,
  onClose,
  onSave,
}) => {
  const [form] = Form.useForm();
  const [receivedBoxes, setReceivedBoxes] = useState<number>(0);
  const [acceptedBoxes, setAcceptedBoxes] = useState<number>(0);
  const [defectiveBoxes, setDefectiveBoxes] = useState<number>(0);

  // Available locations for this warehouse
  const locations = ownerStore
    .getLocations()
    .filter((loc) => loc.warehouseId === warehouseId);

  const quarantineLocations = locations.filter(
    (loc) => loc.type === 'quarantine' || loc.code.toLowerCase().includes('cl')
  );

  const storageLocations = locations.filter((loc) => loc.type !== 'quarantine');

  useEffect(() => {
    if (item && visible) {
      setReceivedBoxes(item.receivedBoxes);
      setAcceptedBoxes(item.acceptedBoxes);
      setDefectiveBoxes(item.defectiveBoxes);

      form.setFieldsValue({
        receivedBoxes: item.receivedBoxes,
        acceptedBoxes: item.acceptedBoxes,
        defectiveBoxes: item.defectiveBoxes,
        lotNumber: item.lotNumber,
        tone: item.tone,
        calibre: item.calibre,
        subgrade: item.subgrade,
        locationId: item.locationId || (storageLocations[0]?.id ?? ''),
        defectiveType: item.defectiveType || 'chipped_edges',
        defectiveAction: item.defectiveAction || 'quarantine_zone',
        defectiveLocationId:
          item.defectiveLocationId ||
          (quarantineLocations[0]?.id ?? storageLocations[0]?.id ?? ''),
        discrepancyReason: item.discrepancyReason || '',
        notes: item.notes || '',
      });
    }
  }, [item, visible]);

  if (!item) return null;

  const handleValuesChange = (_: unknown, allValues: Record<string, unknown>) => {
    const recv = Number(allValues.receivedBoxes || 0);
    const acc = Number(allValues.acceptedBoxes || 0);
    const def = Number(allValues.defectiveBoxes || 0);
    setReceivedBoxes(recv);
    setAcceptedBoxes(acc);
    setDefectiveBoxes(def);
  };

  const handleFinish = (values: Record<string, unknown>) => {
    const recv = Number(values.receivedBoxes || 0);
    const acc = Number(values.acceptedBoxes || 0);
    const def = Number(values.defectiveBoxes || 0);

    const targetLoc = locations.find((l) => l.id === values.locationId);
    const defLoc = locations.find((l) => l.id === values.defectiveLocationId);

    // Calculate discrepancy
    let discrepancyType: GoodsReceiptItem['discrepancyType'] = 'none';
    if (recv < item.orderedBoxes) {
      discrepancyType = 'under_delivered';
    } else if (recv > item.orderedBoxes) {
      discrepancyType = 'over_delivered';
    } else if (def > 0) {
      discrepancyType = 'defective_batch';
    }

    const updatedItem: GoodsReceiptItem = {
      ...item,
      receivedBoxes: recv,
      receivedSqm: Math.round(recv * item.sqmPerBox * 100) / 100,
      acceptedBoxes: acc,
      acceptedSqm: Math.round(acc * item.sqmPerBox * 100) / 100,
      defectiveBoxes: def,
      defectiveSqm: Math.round(def * item.sqmPerBox * 100) / 100,
      defectiveValue: def * item.unitPrice,
      lotNumber: String(values.lotNumber || item.lotNumber),
      tone: String(values.tone || item.tone),
      calibre: String(values.calibre || item.calibre),
      subgrade: (values.subgrade as GoodsReceiptItem['subgrade']) || item.subgrade,
      locationId: String(values.locationId || ''),
      locationCode: targetLoc?.code,
      defectiveType: def > 0 ? (values.defectiveType as DefectType) : undefined,
      defectiveAction: def > 0 ? (values.defectiveAction as DefectAction) : undefined,
      defectiveLocationId: def > 0 ? String(values.defectiveLocationId || '') : undefined,
      defectiveLocationCode: def > 0 ? defLoc?.code : undefined,
      discrepancyType,
      discrepancyReason: String(values.discrepancyReason || ''),
      inspectionStatus:
        acc === recv && def === 0 ? 'passed' : acc > 0 ? 'partial' : 'failed',
      notes: String(values.notes || ''),
    };

    onSave(updatedItem);
    onClose();
  };

  const isMathMismatch = acceptedBoxes + defectiveBoxes !== receivedBoxes;

  return (
    <Modal
      title={
        <div className='space-y-1'>
          <div className='text-base font-bold text-slate-800'>
            Kiểm đếm & Phân bổ vị trí:{' '}
            <span className='text-indigo-900'>{item.productCode}</span>
          </div>
          <div className='text-xs text-slate-500 font-normal'>
            {item.productName} • Quy cách: {item.sqmPerBox} m²/hộp • Giá: {item.unitPrice.toLocaleString('vi-VN')} đ/hộp
          </div>
        </div>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnClose
    >
      <Form
        form={form}
        layout='vertical'
        onFinish={handleFinish}
        onValuesChange={handleValuesChange}
        className='mt-4 space-y-4'
      >
        <div className='p-3 bg-slate-50 rounded-lg border border-slate-200 grid grid-cols-3 gap-3 text-center'>
          <div>
            <Text className='text-xs text-slate-500 block'>Đặt theo PO</Text>
            <Text strong className='text-base text-slate-800'>
              {item.orderedBoxes} hộp ({item.orderedSqm} m²)
            </Text>
          </div>
          <div>
            <Text className='text-xs text-slate-500 block'>Tone / Calibre yêu cầu</Text>
            <Text strong className='text-slate-700'>
              {item.tone} / {item.calibre}
            </Text>
          </div>
          <div>
            <Text className='text-xs text-slate-500 block'>Hạng gạch</Text>
            <Tag color='blue' className='font-semibold'>{item.subgrade}</Tag>
          </div>
        </div>

        {/* Section 1: Số lượng thực nhận */}
        <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
          <Form.Item
            name='receivedBoxes'
            label='SL thực nhận (Hộp)'
            rules={[{ required: true, message: 'Vui lòng nhập SL nhận' }]}
          >
            <Input
              type='number'
              min={0}
              placeholder='Nhập số hộp'
            />
          </Form.Item>

          <Form.Item
            name='acceptedBoxes'
            label='Đạt tiêu chuẩn (Hộp)'
            rules={[{ required: true, message: 'Vui lòng nhập SL đạt' }]}
          >
            <Input
              type='number'
              min={0}
              placeholder='Hộp đạt chuẩn'
            />
          </Form.Item>

          <Form.Item
            name='defectiveBoxes'
            label='Lỗi / Hư hỏng (Hộp)'
            rules={[{ required: true, message: 'Vui lòng nhập SL lỗi' }]}
          >
            <Input
              type='number'
              min={0}
              placeholder='Hộp lỗi/vỡ'
            />
          </Form.Item>
        </div>

        {isMathMismatch && (
          <Alert
            type='error'
            showIcon
            message='Cảnh báo khớp số lượng'
            description={`Tổng số hộp đạt (${acceptedBoxes}) + hàng lỗi (${defectiveBoxes}) = ${acceptedBoxes + defectiveBoxes} hộp, không khớp với SL thực nhận (${receivedBoxes} hộp).`}
          />
        )}

        {/* Section 2: Thông tin lô gạch & KCS */}
        <div className='border-t border-slate-200 pt-3'>
          <Text strong className='text-xs text-slate-500 uppercase tracking-wider block mb-2'>
            Thông số kỹ thuật lô gạch thực tế (Bảo toàn tone màu)
          </Text>
          <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
            <Form.Item
              name='lotNumber'
              label='Số lô (Lot)'
              rules={[{ required: true, message: 'Nhập số lô' }]}
            >
              <Input placeholder='VD: L26-088' />
            </Form.Item>

            <Form.Item
              name='tone'
              label='Mã Tone màu'
              rules={[{ required: true, message: 'Nhập tone màu' }]}
            >
              <Input placeholder='VD: T01' />
            </Form.Item>

            <Form.Item
              name='calibre'
              label='Calibre (Kích thước)'
              rules={[{ required: true, message: 'Nhập calibre' }]}
            >
              <Input placeholder='VD: C2' />
            </Form.Item>

            <Form.Item
              name='subgrade'
              label='Hạng gạch'
              rules={[{ required: true, message: 'Chọn hạng' }]}
            >
              <Select
                options={[
                  { label: 'Hạng A1 (Tiêu chuẩn cao)', value: 'A1' },
                  { label: 'Hạng A2 (Thứ phẩm loại 2)', value: 'A2' },
                  { label: 'Hạng A3 (Loại 3/sứ ép)', value: 'A3' },
                ]}
              />
            </Form.Item>
          </div>
        </div>

        {/* Section 3: Vị trí lưu kho cho hàng đạt */}
        <div className='border-t border-slate-200 pt-3'>
          <Text strong className='text-xs text-slate-500 uppercase tracking-wider block mb-2'>
            Chỉ định vị trí lưu kho cho hàng đạt chuẩn
          </Text>
          <Form.Item
            name='locationId'
            label='Vị trí cất hàng đạt'
            rules={[{ required: true, message: 'Vui lòng chọn vị trí cất hàng' }]}
          >
            <Select
              placeholder='Chọn vị trí kho...'
              options={locations.map((loc) => ({
                label: `${loc.code} — ${loc.zoneName} (${loc.currentBoxes}/${loc.capacityBoxes} hộp)`,
                value: loc.id,
              }))}
            />
          </Form.Item>
        </div>

        {/* Section 4: Hàng lỗi (nếu có) */}
        {defectiveBoxes > 0 && (
          <div className='border-t border-rose-200 pt-3 bg-rose-50/50 p-3 rounded-lg border'>
            <Text strong className='text-xs text-rose-700 uppercase tracking-wider block mb-2'>
              Xử lý & Cách ly hàng hư hỏng ({defectiveBoxes} hộp)
            </Text>
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
              <Form.Item
                name='defectiveType'
                label='Dạng lỗi'
                rules={[{ required: true, message: 'Chọn dạng lỗi' }]}
              >
                <Select options={DEFECT_TYPE_OPTIONS} />
              </Form.Item>

              <Form.Item
                name='defectiveAction'
                label='Hướng giải quyết'
                rules={[{ required: true, message: 'Chọn hướng giải quyết' }]}
              >
                <Select options={DEFECT_ACTION_OPTIONS} />
              </Form.Item>

              <Form.Item
                name='defectiveLocationId'
                label='Vị trí lưu kho cách ly'
              >
                <Select
                  options={locations.map((loc) => ({
                    label: `${loc.code} (${loc.zoneName})`,
                    value: loc.id,
                  }))}
                />
              </Form.Item>
            </div>
          </div>
        )}

        {/* Section 5: Lý do chênh lệch & Ghi chú */}
        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 pt-3'>
          <Form.Item
            name='discrepancyReason'
            label='Lý do chênh lệch (nếu giao thiếu/thừa)'
          >
            <Input placeholder='VD: Nhà máy thiếu lô T01, giao trước 1 phần' />
          </Form.Item>

          <Form.Item name='notes' label='Ghi chú kiểm hàng'>
            <Input placeholder='VD: Thùng nguyên vẹn, pallet quấn PE kỹ' />
          </Form.Item>
        </div>

        <div className='flex items-center justify-end gap-3 pt-3 border-t border-slate-200'>
          <Button onClick={onClose}>Huỷ bỏ</Button>
          <Button
            type='primary'
            htmlType='submit'
            disabled={isMathMismatch}
            style={{ backgroundColor: '#11025e', borderColor: '#11025e' }}
          >
            Lưu kết quả kiểm hàng
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
