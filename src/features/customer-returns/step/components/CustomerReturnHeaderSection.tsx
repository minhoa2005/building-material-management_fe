import React from 'react';
import { Breadcrumb, Tag } from '@shared/ui';
import { UndoOutlined, HomeOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

interface CustomerReturnHeaderSectionProps {
  returnDaysWindow: number;
}

export const CustomerReturnHeaderSection: React.FC<CustomerReturnHeaderSectionProps> = React.memo(({
  returnDaysWindow,
}) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-3 border-b border-border-divider pb-4">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        items={[
          {
            title: (
              <span
                onClick={() => navigate('/')}
                className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-main cursor-pointer"
              >
                <HomeOutlined />
                Trang chủ
              </span>
            ),
          },
          {
            title: (
              <span
                onClick={() => navigate('/returns')}
                className="text-xs text-text-muted hover:text-text-main cursor-pointer"
              >
                Hàng Khách Trả
              </span>
            ),
          },
          {
            title: (
              <span className="text-xs font-semibold text-text-main">
                Ghi Nhận Hàng Khách Trả (M-S08)
              </span>
            ),
          },
        ]}
      />

      {/* Screen Title & Info */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <UndoOutlined className="text-xl" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
                Ghi Nhận Hàng Khách Trả
              </h1>
              <Tag className="border-0 bg-brand/10 font-mono text-xs font-semibold text-brand">
                M-S08 · UC-92
              </Tag>
            </div>
            <p className="text-xs text-text-muted sm:text-sm">
              Lập biên bản trả hàng từ đơn xuất kho thực tế, chuyển giao thủ kho kiểm đếm và phân bổ nhập kho
            </p>
          </div>
        </div>

        {/* Policy Notice Badge */}
        <div className="flex items-center gap-1.5 self-start rounded-lg border border-border-divider bg-bg-card px-3 py-1.5 text-xs text-text-secondary sm:self-center">
          <InfoCircleOutlined className="text-brand" />
          <span>
            Hạn nhận trả theo chính sách: <strong className="text-text-main">{returnDaysWindow} ngày</strong>
          </span>
        </div>
      </div>
    </div>
  );
});

CustomerReturnHeaderSection.displayName = 'CustomerReturnHeaderSection';
