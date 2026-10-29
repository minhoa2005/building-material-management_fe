import React from 'react';
import { InfoCircleOutlined, TagsOutlined } from '@ant-design/icons';
import { Card, Tag, Typography } from '@shared/ui';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';

const { Text } = Typography;

export interface LotProductSummaryCardProps {
  product?: TileProductDetail | null;
  boxSqm: number;
  existingLots: TileLot[];
}

export const LotProductSummaryCard: React.FC<LotProductSummaryCardProps> = ({
  product,
  boxSqm,
  existingLots,
}) => {
  if (!product) {
    return (
      <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs'>
        <div className='flex items-center gap-2 text-gray-500'>
          <InfoCircleOutlined />
          <span className='text-sm'>Vui lòng chọn sản phẩm gạch để xem thông số chi tiết.</span>
        </div>
      </Card>
    );
  }

  const totalBoxes = existingLots.reduce((acc, l) => acc + (l.remainingBoxes || 0), 0);
  const totalSqm = existingLots.reduce((acc, l) => acc + (l.remainingSqm || 0), 0);

  return (
    <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs space-y-4'>
      <div className='flex items-center gap-2 border-b border-[#e6e8f0] pb-3'>
        <TagsOutlined className='text-base text-[#11025e]' />
        <h3 className='m-0 text-base font-bold text-gray-900'>
          Thông Tin Sản Phẩm Được Chọn
        </h3>
      </div>

      <div className='space-y-3'>
        <div>
          <div className='text-xs text-gray-500'>Tên sản phẩm</div>
          <div className='font-bold text-gray-900'>{product.name}</div>
          <div className='text-xs font-mono font-medium text-[#11025e]'>{product.sku}</div>
        </div>

        <div className='grid grid-cols-2 gap-2 rounded-lg bg-[#f8f9fc] p-3 text-xs'>
          <div>
            <span className='text-gray-500'>Hãng / Thương hiệu:</span>
            <div className='font-semibold text-gray-800'>{product.brand || 'Prime'}</div>
          </div>
          <div>
            <span className='text-gray-500'>Phân loại:</span>
            <div className='font-semibold text-gray-800'>{product.category}</div>
          </div>
          <div>
            <span className='text-gray-500'>Kích thước danh định:</span>
            <div className='font-semibold text-gray-800'>
              {product.dimensions
                ? `${product.dimensions.length} × ${product.dimensions.width} mm`
                : '800 × 800 mm'}
            </div>
          </div>
          <div>
            <span className='text-gray-500'>Độ dày men / xương:</span>
            <div className='font-semibold text-gray-800'>
              {product.dimensions?.thickness || 9.5} mm
            </div>
          </div>
          <div>
            <span className='text-gray-500'>Định mức đóng gói:</span>
            <div className='font-semibold text-[#11025e]'>{boxSqm} m²/hộp</div>
          </div>
          <div>
            <span className='text-gray-500'>Bề mặt men:</span>
            <div className='font-semibold text-gray-800'>{product.surface || 'Bóng vi tinh'}</div>
          </div>
        </div>

        {/* Existing lots in system */}
        <div className='border-t border-[#e6e8f0] pt-3'>
          <div className='flex items-center justify-between text-xs'>
            <span className='text-gray-600'>Lô hiện có trong kho:</span>
            <span className='font-bold text-[#11025e]'>{existingLots.length} lô</span>
          </div>
          <div className='mt-1 flex items-center justify-between text-xs'>
            <span className='text-gray-600'>Tổng tồn kho:</span>
            <span className='font-semibold text-gray-900'>
              {totalBoxes.toLocaleString('vi-VN')} hộp (~{totalSqm.toLocaleString('vi-VN')} m²)
            </span>
          </div>

          {existingLots.length > 0 && (
            <div className='mt-2 space-y-1.5'>
              <Text className='text-[11px] text-gray-500'>Các lô đã có:</Text>
              <div className='flex flex-wrap gap-1'>
                {existingLots.slice(0, 5).map((l) => (
                  <Tag key={l.id} className='text-[11px]'>
                    Tone: {l.colorTone} • Cỡ: {l.calibre}
                  </Tag>
                ))}
                {existingLots.length > 5 && (
                  <Tag className='text-[11px] text-gray-400'>
                    +{existingLots.length - 5} lô khác
                  </Tag>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};

