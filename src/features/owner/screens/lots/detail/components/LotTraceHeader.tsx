import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  EyeOutlined,
  FilePdfOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Button, Space, Tag, Typography, message } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

const { Title } = Typography;

export interface LotTraceHeaderProps {
  lot: TileLot;
  openerType?: 'lot-detail' | 'defective-good' | 'lots-list';
  openerDocCode?: string;
  openerDocId?: string;
  onExportPdf?: () => void;
}

export const LotTraceHeader: React.FC<LotTraceHeaderProps> = ({
  lot,
  openerType = 'lot-detail',
  openerDocCode,
  openerDocId,
  onExportPdf,
}) => {
  const navigate = useNavigate();

  // Dynamic breadcrumb construction based on entry point
  const breadcrumbItems = React.useMemo(() => {
    if (openerType === 'defective-good' && openerDocId) {
      return [
        { title: 'Trang chủ', href: '/' },
        { title: 'Hàng Lỗi Hỏng', href: '/defective-goods' },
        {
          title: `Phiếu lỗi: ${openerDocCode || openerDocId}`,
          href: `/defective-goods/${openerDocId}`,
        },
        { title: `Truy xuất lô: ${lot.lotNumber}` },
      ];
    }

    return [
      { title: 'Trang chủ', href: '/' },
      { title: 'Lô Hàng', href: '/lots' },
      { title: `Lô ${lot.lotNumber}`, href: `/lots/${lot.id}` },
      { title: 'Truy xuất nguồn gốc' },
    ];
  }, [openerType, openerDocCode, openerDocId, lot]);

  const handleBack = () => {
    if (openerType === 'defective-good' && openerDocId) {
      navigate(`/defective-goods/${openerDocId}`);
    } else {
      navigate(`/lots/${lot.id}`);
    }
  };

  const handleExportPdf = () => {
    if (onExportPdf) {
      onExportPdf();
      return;
    }
    message.loading('Đang khởi tạo tài liệu PDF hồ sơ truy xuất nguồn gốc...');
    setTimeout(() => {
      window.print();
    }, 300);
  };

  return (
    <div className='space-y-4'>
      {/* 1. Breadcrumbs */}
      <Breadcrumb items={breadcrumbItems} />

      {/* 2. Header Content */}
      <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
        <div className='space-y-1.5'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <Button
              type='default'
              icon={<ArrowLeftOutlined />}
              onClick={handleBack}
              size='small'
              className='hover:border-[#11025e]! hover:text-[#11025e]!'
            >
              Quay lại
            </Button>
            <Title level={3} className='mb-0! text-gray-900'>
              Truy Xuất Nguồn Gốc Lô Gạch
            </Title>
            <Tag
              color='purple'
              className='mr-0! font-mono text-sm font-bold text-[#11025e]'
            >
              {lot.lotNumber}
            </Tag>
            <Tag color='geekblue' className='mr-0! font-medium'>
              Tone: {lot.colorTone}
            </Tag>
            <Tag color='cyan' className='mr-0! font-medium'>
              Cỡ: {lot.calibre}
            </Tag>
            <Tag color='blue' className='mr-0! font-medium'>
              Hạng {lot.grade || 'A1'}
            </Tag>
          </div>

          <p className='text-xs text-gray-500'>
            Hồ sơ đối soát toàn trình từ Đơn mua hàng (PO) &rarr; Nhà cung cấp &rarr; Phiếu nhập & kiểm hàng &rarr; Vị trí lưu kho &rarr; Đổi trạng thái &rarr; Xuất giao khách hàng (UC-109)
          </p>
        </div>

        {/* Action Buttons */}
        <Space wrap>
          <Button
            type='default'
            icon={<EyeOutlined />}
            onClick={() => navigate(`/lots/${lot.id}`)}
          >
            Chi tiết lô (M-N05)
          </Button>

          <Button
            type='primary'
            icon={<FilePdfOutlined />}
            onClick={handleExportPdf}
            className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
          >
            Xuất PDF hồ sơ truy xuất
          </Button>
        </Space>
      </div>
    </div>
  );
};
