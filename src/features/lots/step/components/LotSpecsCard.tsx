import React from 'react';
import { ExperimentOutlined } from '@ant-design/icons';
import { Card, Form, Input, Select } from '@shared/ui';
import type { SupplierPartner } from '@features/suppliers/types';

export interface LotSpecsCardProps {
  grade: 'A1' | 'A2' | 'B';
  onGradeChange: (val: 'A1' | 'A2' | 'B') => void;
  factoryBatchCode: string;
  onFactoryBatchCodeChange: (val: string) => void;
  shadeVariation: 'V1' | 'V2' | 'V3' | 'V4';
  onShadeVariationChange: (val: 'V1' | 'V2' | 'V3' | 'V4') => void;
  manufactureDateYmd: string;
  onManufactureDateChange: (val: string) => void;
  todayYmd: string;
  allSuppliers: SupplierPartner[];
  supplierName: string;
  onSupplierChange: (val: string) => void;
}

export const LotSpecsCard: React.FC<LotSpecsCardProps> = ({
  grade,
  onGradeChange,
  factoryBatchCode,
  onFactoryBatchCodeChange,
  shadeVariation,
  onShadeVariationChange,
  manufactureDateYmd,
  onManufactureDateChange,
  todayYmd,
  allSuppliers,
  supplierName,
  onSupplierChange,
}) => {
  return (
    <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs space-y-4'>
      <div className='flex items-center gap-2 border-b border-[#e6e8f0] pb-3'>
        <ExperimentOutlined className='text-base text-[#11025e]' />
        <h2 className='m-0 text-base font-bold text-text-main'>
          Thông Số Kỹ Thuật & Tiêu Chuẩn Xuất Xưởng
        </h2>
      </div>

      <div className='space-y-4'>
        {/* Phẩm cấp, Mã mẻ nung, Độ biến sắc */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
          {/* Phẩm cấp */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Phẩm cấp kiểm định
                </span>
              }
              className='mb-1!'
            >
              <Select
                value={grade}
                onChange={(val) => onGradeChange(val as 'A1' | 'A2' | 'B')}
                options={[
                  { value: 'A1', label: 'Loại 1 (A1 - Chuẩn cao cấp)' },
                  { value: 'A2', label: 'Loại 2 (A2 - Tiêu chuẩn)' },
                  { value: 'B', label: 'Loại B (Thứ phẩm)' },
                ]}
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Theo tiêu chuẩn nhà máy
            </span>
          </div>

          {/* Mã mẻ nung lò */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Mã mẻ nung lò
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={factoryBatchCode}
                onChange={(e) => onFactoryBatchCodeChange(e.target.value)}
                placeholder='VD: #M-PR-9921...'
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Mã kíp nung vỏ bao bì
            </span>
          </div>

          {/* Độ biến sắc */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Độ biến sắc (Shade)
                </span>
              }
              className='mb-1!'
            >
              <Select
                value={shadeVariation}
                onChange={(val) =>
                  onShadeVariationChange(val as 'V1' | 'V2' | 'V3' | 'V4')
                }
                options={[
                  { value: 'V1', label: 'V1 (Đồng đều sắc)' },
                  { value: 'V2', label: 'V2 (Biến đổi nhẹ)' },
                  { value: 'V3', label: 'V3 (Biến đổi trung bình)' },
                  { value: 'V4', label: 'V4 (Biến đổi ấn tượng)' },
                ]}
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Chỉ số biến sắc bề mặt
            </span>
          </div>
        </div>

        {/* Ngày sản xuất & Nhà cung cấp */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {/* Ngày sản xuất <= hôm nay */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Ngày sản xuất (≤ hôm nay)
                </span>
              }
              className='mb-1!'
            >
              <Input
                type='date'
                max={todayYmd}
                value={manufactureDateYmd}
                onChange={(e) => onManufactureDateChange(e.target.value)}
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Ngày xuất xưởng tại nhà máy
            </span>
          </div>

          {/* Nhà cung cấp */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Nhà cung cấp
                </span>
              }
              className='mb-1!'
            >
              <Select
                showSearch
                placeholder='Chọn hoặc chọn nhà cung cấp...'
                value={supplierName || undefined}
                onChange={(val) => onSupplierChange(val)}
                filterOption={(input, option) =>
                  String(option?.label || '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={allSuppliers.map((s) => ({
                  value: s.name,
                  label: `${s.name} (${s.code})`,
                }))}
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Đơn vị sản xuất / phân phối
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
};

