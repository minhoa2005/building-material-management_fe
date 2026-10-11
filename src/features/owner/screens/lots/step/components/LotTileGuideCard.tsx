import React from 'react';
import { SafetyCertificateOutlined } from '@ant-design/icons';
import { Card } from '@shared/ui';

export const LotTileGuideCard: React.FC = () => {
  return (
    <Card className='border-[#e6e8f0] bg-white p-5 rounded-xl shadow-2xs space-y-4'>
      <div className='flex items-center gap-2 border-b border-[#e6e8f0] pb-3'>
        <SafetyCertificateOutlined className='text-base text-[#11025e]' />
        <h3 className='m-0 text-base font-bold text-gray-900'>
          Quy Chuẩn Quản Lý Tone & Calibre
        </h3>
      </div>

      <div className='space-y-3 text-xs text-gray-600'>
        <div className='rounded-lg border border-[#e6e8f0] bg-[#f8f9fc] p-3 space-y-1.5'>
          <div className='font-bold text-gray-900 flex items-center gap-1.5'>
            <span className='inline-block h-2 w-2 rounded-full bg-[#11025e]'></span>
            1. Tone Màu Sắc Độ (Shade Tone)
          </div>
          <p className='m-0 leading-relaxed text-gray-600'>
            Hình thành từ nhiệt độ nung lò và độ ẩm men thực tế. Các lô khác mã tone sẽ có độ sáng/tối khác nhau, tuyệt đối không thi công chung một mảng diện tích.
          </p>
        </div>

        <div className='rounded-lg border border-[#e6e8f0] bg-[#f8f9fc] p-3 space-y-1.5'>
          <div className='font-bold text-gray-900 flex items-center gap-1.5'>
            <span className='inline-block h-2 w-2 rounded-full bg-[#11025e]'></span>
            2. Cỡ Kích Thước (Calibre Size)
          </div>
          <p className='m-0 leading-relaxed text-gray-600'>
            Sai số co ngót tự nhiên sau nung (sai số 1–2 mm). Không lát xen kẽ các calibre khác nhau vì sẽ làm cong lệch đường ron chỉ gạch.
          </p>
        </div>

        <div className='rounded-lg border border-[#e6e8f0] bg-[#f8f9fc] p-3 space-y-1.5'>
          <div className='font-bold text-gray-900 flex items-center gap-1.5'>
            <span className='inline-block h-2 w-2 rounded-full bg-[#11025e]'></span>
            3. Nguyên Tắc Xuất Kho & Kiểm Kê
          </div>
          <p className='m-0 leading-relaxed text-gray-600'>
            Thủ kho kiểm tra mã tone và cỡ in trên vỏ hộp. Mỗi pallet hoặc đơn hàng giao công trình bắt buộc phải đồng nhất 100% mã lô.
          </p>
        </div>
      </div>
    </Card>
  );
};
