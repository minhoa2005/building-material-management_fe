import React from 'react';
import { InboxOutlined } from '@ant-design/icons';
import { Card, Form, Input, Select } from '@shared/ui';
import type { Warehouse } from '@features/warehouses/types';

export interface LotWarehouseCardProps {
  importDocNumber: string;
  onImportDocNumberChange: (val: string) => void;
  allWarehouses: Warehouse[];
  warehouseName: string;
  onWarehouseNameChange: (val: string) => void;
  initialBoxes: number;
  onInitialBoxesChange: (val: number) => void;
  boxSqm: number;
  notes: string;
  onNotesChange: (val: string) => void;
}

export const LotWarehouseCard: React.FC<LotWarehouseCardProps> = ({
  importDocNumber,
  onImportDocNumberChange,
  allWarehouses,
  warehouseName,
  onWarehouseNameChange,
  initialBoxes,
  onInitialBoxesChange,
  boxSqm,
  notes,
  onNotesChange,
}) => {
  return (
    <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs space-y-4'>
      <div className='flex items-center gap-2 border-b border-[#e6e8f0] pb-3'>
        <InboxOutlined className='text-base text-[#11025e]' />
        <h2 className='m-0 text-base font-bold text-text-main'>
          Nhập Kho & Tiếp Nhận
        </h2>
      </div>

      <div className='space-y-4'>
        {/* Phiếu nhập nguồn & Kho lưu trữ */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {/* Phiếu nhập nguồn */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Phiếu nhập nguồn
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={importDocNumber}
                onChange={(e) => onImportDocNumberChange(e.target.value)}
                placeholder='VD: PN-2026-0088...'
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Tự động điền khi tạo từ màn hình phiếu nhập
            </span>
          </div>

          {/* Kho lưu trữ */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Kho lưu trữ mặc định
                </span>
              }
              className='mb-1!'
            >
              <Select
                value={warehouseName}
                onChange={(val) => onWarehouseNameChange(val)}
                options={allWarehouses.map((w) => ({
                  value: w.name,
                  label: w.name,
                }))}
                className='w-full'
              />
            </Form.Item>
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Kho tiếp nhận lô hàng
            </span>
          </div>
        </div>

        {/* Số lượng hộp ban đầu (nếu có) */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-text-main'>
                Số lượng nhập ban đầu (hộp)
              </span>
            }
            className='mb-1!'
          >
            <Input
              type='number'
              min={0}
              value={initialBoxes || ''}
              onChange={(e) => onInitialBoxesChange(Number(e.target.value))}
              placeholder='Nhập số hộp ban đầu (có thể cập nhật sau khi kiểm hàng)...'
              className='w-full'
            />
          </Form.Item>
          {initialBoxes > 0 && (
            <span className='text-(length:--font-size-sm) font-medium text-[#11025e]'>
              Quy đổi diện tích:~{' '}
              {(initialBoxes * boxSqm).toLocaleString('vi-VN')} m² (với định mức {boxSqm} m²/hộp)
            </span>
          )}
        </div>

        {/* Ghi chú */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-text-main'>
                Ghi chú (Tối đa 500 ký tự)
              </span>
            }
            className='mb-1!'
          >
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder='Ghi chú về tình trạng đóng gói, lưu ý khi bốc dỡ hoặc ghép tone...'
              className='w-full'
            />
          </Form.Item>
        </div>
      </div>
    </Card>
  );
};

