import React from 'react';
import {
  AppstoreOutlined,
  ExclamationCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Select,
  Tag,
} from '@shared/ui';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';
import { formatMetreDimensions } from '@shared/lib/units';

export interface LotBasicInfoCardProps {
  allProducts: TileProductDetail[];
  productId: string;
  onProductChange: (id: string) => void;
  selectedProduct?: TileProductDetail | null;
  boxSqm: number;
  lotNumber: string;
  onLotNumberChange: (val: string) => void;
  onAutoGenerateLotNumber: () => void;
  isDuplicateLotNumber: boolean;
  tone: string;
  onToneChange: (val: string) => void;
  calibre: string;
  onCalibreChange: (val: string) => void;
  sameToneCalibreLot?: TileLot | null;
}

export const LotBasicInfoCard: React.FC<LotBasicInfoCardProps> = ({
  allProducts,
  productId,
  onProductChange,
  selectedProduct,
  boxSqm,
  lotNumber,
  onLotNumberChange,
  onAutoGenerateLotNumber,
  isDuplicateLotNumber,
  tone,
  onToneChange,
  calibre,
  onCalibreChange,
  sameToneCalibreLot,
}) => {
  return (
    <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs space-y-4'>
      <div className='flex items-center gap-2 border-b border-[#e6e8f0] pb-3'>
        <AppstoreOutlined className='text-base text-[#11025e]' />
        <h2 className='m-0 text-base font-bold text-text-main'>
          Thông Tin Nhận Diện & Định Danh Lô
        </h2>
      </div>

      <div className='space-y-4'>
        {/* 1. Chọn sản phẩm gạch * */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-text-main'>
                Sản phẩm gạch *
              </span>
            }
            className='mb-1!'
          >
            <Select
              showSearch
              placeholder='Chọn sản phẩm đang kinh doanh...'
              value={productId || undefined}
              onChange={onProductChange}
              filterOption={(input, option) =>
                String(option?.label || '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              options={allProducts.map((p) => ({
                value: p.id,
                label: `${p.sku} - ${p.name} (${p.brand}, ${p.category})`,
              }))}
              className='w-full'
            />
          </Form.Item>
          {selectedProduct && (
            <div className='flex flex-wrap items-center gap-2 pt-1 text-xs text-text-secondary'>
              <Tag color='geekblue' className='font-medium'>
                SKU: {selectedProduct.sku}
              </Tag>
              <Tag color='purple'>Hãng: {selectedProduct.brand}</Tag>
              <Tag color='cyan'>
                Quy cách: {formatMetreDimensions(selectedProduct.dimensions?.length, selectedProduct.dimensions?.width)}
              </Tag>
              <span className='font-medium text-[#11025e]'>
                Định mức: <strong>{boxSqm}</strong> m²/hộp
              </span>
            </div>
          )}
        </div>

        {/* 2. Mã lô hàng * + Tự sinh */}
        <div>
          <Form.Item
            label={
              <span className='text-xs font-semibold text-text-main'>
                Mã lô hàng * (In trên bao bì vỏ hộp)
              </span>
            }
            className='mb-1!'
          >
            <div className='flex gap-2'>
              <Input
                value={lotNumber}
                onChange={(e) => onLotNumberChange(e.target.value)}
                placeholder='VD: LOT-PR-261011-01, BATCH-9921...'
                className='flex-1'
              />
              <Button
                type='default'
                icon={<ThunderboltOutlined />}
                onClick={onAutoGenerateLotNumber}
                className='border-[#d9d5f7]! text-[#11025e]! hover:border-[#11025e]! hover:text-[#24128f]!'
              >
                Tự sinh
              </Button>
            </div>
          </Form.Item>
          {isDuplicateLotNumber ? (
            <div className='flex items-center gap-1 pt-1 text-xs font-medium text-status-danger'>
              <ExclamationCircleOutlined />
              <span>
                Mã lô "{lotNumber}" đã tồn tại cho sản phẩm này. Vui lòng nhập
                mã khác hoặc bấm Tự sinh.
              </span>
            </div>
          ) : (
            <span className='text-(length:--font-size-sm) text-text-secondary'>
              Định dạng tự sinh chuẩn: <code>SP-YYMMDD-xx</code>. Mã lô phải
              duy nhất trong phạm vi sản phẩm.
            </span>
          )}
        </div>

        {/* 3. Tone màu & Cỡ kích thước */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {/* Tone */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Tone màu * (1–20 ký tự)
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={tone}
                onChange={(e) => onToneChange(e.target.value)}
                maxLength={20}
                placeholder='VD: B08, Tone A2, Vàng Kem...'
                className='w-full'
              />
            </Form.Item>
            <div className='flex items-center justify-between text-(length:--font-size-sm) text-text-secondary'>
              <span>Mã tone in trên vỏ hộp</span>
              <span>{tone.length}/20</span>
            </div>
          </div>

          {/* Cỡ / Calibre */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-text-main'>
                  Cỡ kích thước (Calibre) * (1–20 ký tự)
                </span>
              }
              className='mb-1!'
            >
              <Input
                value={calibre}
                onChange={(e) => onCalibreChange(e.target.value)}
                maxLength={20}
                placeholder='VD: C2, Cỡ 01, 799x799...'
                className='w-full'
              />
            </Form.Item>
            <div className='flex items-center justify-between text-(length:--font-size-sm) text-text-secondary'>
              <span>Mã cỡ chuẩn KCS nhà máy</span>
              <span>{calibre.length}/20</span>
            </div>
          </div>
        </div>

        {/* Non-blocking warning: Same product with SAME Tone + Cỡ */}
        {sameToneCalibreLot && (
          <Alert
            type='warning'
            showIcon
            icon={<ExclamationCircleOutlined />}
            title='Cảnh báo: Có thể cùng màu sắc với lô đã có'
            description={
              <div>
                Sản phẩm này đã có lô{' '}
                <strong className='text-text-main'>
                  "{sameToneCalibreLot.lotNumber}"
                </strong>{' '}
                có cùng Tone{' '}
                <strong className='text-text-main'>
                  "{sameToneCalibreLot.colorTone}"
                </strong>{' '}
                và Cỡ{' '}
                <strong className='text-text-main'>
                  "{sameToneCalibreLot.calibre}"
                </strong>
                . Hai lô này có thể lát liền kề được nhưng cần kiểm tra mẫu
                thực tế (vẫn cho phép tạo riêng).
              </div>
            }
            className='border-status-warning-border bg-status-warning-light/70 text-xs'
          />
        )}
      </div>
    </Card>
  );
};

