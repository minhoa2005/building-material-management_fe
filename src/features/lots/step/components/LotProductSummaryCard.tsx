import React from 'react';
import { InfoCircleOutlined, TagsOutlined } from '@ant-design/icons';
import { Card, Tag, Typography } from '@shared/ui';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';
import { formatMetreDimensions, formatMetres } from '@shared/lib/units';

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
        <div className='flex items-center gap-2 text-text-secondary'>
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
        <h3 className='m-0 text-base font-bold text-text-main'>
          Thông Tin Sản Phẩm Được Chọn
        </h3>
      </div>

      <div className='space-y-3'>
        <div>
          <div className='text-xs text-text-secondary'>Tên sản phẩm</div>
          <div className='font-bold text-text-main'>{product.name}</div>
          <div className='text-xs font-mono font-medium text-[#11025e]'>{product.sku}</div>
        </div>

        <div className='grid grid-cols-2 gap-2 rounded-md bg-[#f8f9fc] p-3 text-xs'>
          <div>
            <span className='text-text-secondary'>Hãng / Thương hiệu:</span>
            <div className='font-semibold text-text-main'>{product.brand || 'Prime'}</div>
          </div>
          <div>
            <span className='text-text-secondary'>Phân loại:</span>
            <div className='font-semibold text-text-main'>{product.category}</div>
          </div>
          <div>
            <span className='text-text-secondary'>Kích thước danh định:</span>
            <div className='font-semibold text-text-main'>
              {product.dimensions
                ? formatMetreDimensions(product.dimensions.length, product.dimensions.width)
                : '0,8 × 0,8 m'}
            </div>
          </div>
          <div>
            <span className='text-text-secondary'>Độ dày men / xương:</span>
            <div className='font-semibold text-text-main'>
              {formatMetres(product.dimensions?.thickness || 9.5)}
            </div>
          </div>
          <div>
            <span className='text-text-secondary'>Định mức đóng gói:</span>
            <div className='font-semibold text-[#11025e]'>{boxSqm} m²/hộp</div>
          </div>
          <div>
            <span className='text-text-secondary'>Bề mặt men:</span>
            <div className='font-semibold text-text-main'>{product.surface || 'Bóng vi tinh'}</div>
          </div>
        </div>

        {/* Existing lots in system */}
        <div className='border-t border-[#e6e8f0] pt-3'>
          <div className='flex items-center justify-between text-xs'>
            <span className='text-text-secondary'>Lô hiện có trong kho:</span>
            <span className='font-bold text-[#11025e]'>{existingLots.length} lô</span>
          </div>
          <div className='mt-1 flex items-center justify-between text-xs'>
            <span className='text-text-secondary'>Tổng tồn kho:</span>
            <span className='font-semibold text-text-main'>
              {totalBoxes.toLocaleString('vi-VN')} hộp (~{totalSqm.toLocaleString('vi-VN')} m²)
            </span>
          </div>

          {existingLots.length > 0 && (
            <div className='mt-2 space-y-2'>
              <Text className='text-(length:--font-size-sm) text-text-secondary'>Các lô đã có:</Text>
              <div className='flex flex-wrap gap-1'>
                {existingLots.slice(0, 5).map((l) => (
                  <Tag key={l.id} className='text-(length:--font-size-sm)'>
                    Tone: {l.colorTone}, Cỡ: {l.calibre}
                  </Tag>
                ))}
                {existingLots.length > 5 && (
                  <Tag className='text-(length:--font-size-sm) text-text-muted'>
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

