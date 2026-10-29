import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  CompassOutlined,
  FileTextOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState, Table, Tag } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import {
  getDefectTypeLabel,
  getSourceTypeLabel,
  getResolutionLabel,
  renderSeverityTag,
  renderStatusTag,
} from '../../detail/components/defectiveBadges';

const formatVND = (num: number): string => {
  return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
};

export interface DefectiveGoodsTableProps {
  goods: DefectiveGood[];
  onClearFilters?: () => void;
}

export const DefectiveGoodsTable: React.FC<DefectiveGoodsTableProps> = ({
  goods,
  onClearFilters,
}) => {
  const navigate = useNavigate();

  const columns = [
    // Cột 1: Biên bản & Thời gian
    {
      title: 'Hồ Sơ & Thời Gian',
      key: 'code',
      width: 170,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-text-main text-xs hover:text-brand transition-colors">
              {record.code}
            </span>
          </div>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <FileTextOutlined className="text-[10px]" />
            <span>{record.detectedAt}</span>
          </div>
        </div>
      ),
    },

    // Cột 2: Sản phẩm & Lô gạch
    {
      title: 'Sản Phẩm & Lô',
      key: 'product',
      width: 250,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-1">
          <div className="font-mono font-bold text-xs text-text-main">
            {record.productSku}
          </div>
          <div className="text-[11px] text-text-secondary truncate max-w-[230px]" title={record.productName}>
            {record.productName}
          </div>
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            <span className="font-mono text-brand font-semibold">
              {record.lotNumber}
            </span>
            <span className="text-text-muted">•</span>
            <Tag className="px-1! py-0! text-[10px] bg-brand-light text-brand border-border-brand/20">
              Tone {record.colorTone}
            </Tag>
            <Tag className="px-1! py-0! text-[10px] bg-bg-neutral text-text-secondary border-border-divider">
              Cal {record.calibre}
            </Tag>
          </div>
        </div>
      ),
    },

    // Cột 3: Kho & Vị trí
    {
      title: 'Kho / Vị Trí Lưu',
      key: 'location',
      width: 180,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-text-main">
            {record.warehouseName}
          </div>
          <div className="flex items-center gap-1">
            <span className="font-mono font-bold text-brand text-xs bg-brand-light/50 px-1.5 py-0.2 rounded">
              {record.locationCode}
            </span>
          </div>
          <div className="text-[11px] text-text-muted truncate max-w-[170px]" title={record.locationName}>
            {record.locationName}
          </div>
        </div>
      ),
    },

    // Cột 4: Số lượng lỗi & Tổn thất
    {
      title: 'Số Lượng Lỗi',
      key: 'quantity',
      width: 150,
      align: 'right' as const,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-0.5 text-right">
          <div className="font-mono font-black text-status-error text-sm">
            {record.boxes} <span className="text-xs font-normal text-text-muted">hộp</span>
          </div>
          <div className="text-[11px] font-mono font-bold text-text-secondary">
            ({record.sqm.toFixed(2)} m²)
          </div>
          <div className="text-[11px] text-text-muted font-mono" title="Tổn thất ước tính">
            {formatVND(record.estimatedLossValue)}
          </div>
        </div>
      ),
    },

    // Cột 5: Dạng lỗi & Mức độ
    {
      title: 'Dạng Lỗi & Mức Độ',
      key: 'defect',
      width: 180,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-1">
          <div className="text-xs font-bold text-text-main">
            {getDefectTypeLabel(record.defectType)}
          </div>
          <div>{renderSeverityTag(record.defectSeverity)}</div>
        </div>
      ),
    },

    // Cột 6: Nguồn phát sinh & Chứng từ
    {
      title: 'Nguồn & Chứng Từ',
      key: 'source',
      width: 180,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-1">
          <div className="text-xs text-text-secondary">
            {getSourceTypeLabel(record.sourceType)}
          </div>
          {record.sourceDocLink ? (
            <Link
              to={record.sourceDocLink}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 font-mono text-xs text-brand font-semibold hover:underline"
            >
              {record.sourceDocCode}
            </Link>
          ) : (
            <span className="font-mono text-xs text-text-main font-semibold">
              {record.sourceDocCode}
            </span>
          )}
        </div>
      ),
    },

    // Cột 7: Hướng xử lý & Trạng thái
    {
      title: 'Xử Lý & Trạng Thái',
      key: 'status',
      width: 190,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="space-y-1.5">
          <div>{renderStatusTag(record.status)}</div>
          <div className="text-[11px] text-text-secondary">
            <span className="text-text-muted">Hướng: </span>
            <span className="font-semibold text-text-main">
              {getResolutionLabel(record.resolution)}
            </span>
          </div>
        </div>
      ),
    },

    // Thao tác (hành động chi tiết)
    {
      title: 'Thao Tác',
      key: 'action',
      width: 100,
      align: 'center' as const,
      render: (_: unknown, record: DefectiveGood) => (
        <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/lots/${record.lotId || record.lotNumber}/trace`)}
            className="px-1.5! text-xs text-text-secondary hover:text-brand"
            title="Truy xuất nguồn gốc lô"
          >
            <CompassOutlined className="text-xs" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/defective-goods/${record.id}`)}
            className="px-1.5! text-xs text-brand"
            title="Xem chi tiết hồ sơ"
          >
            <ArrowRightOutlined className="text-xs" />
          </Button>
        </div>
      ),
    },
  ];

  if (goods.length === 0) {
    return (
      <Card className="border-border-divider shadow-xs p-12 text-center">
        <EmptyState
          description={
            <div className="space-y-1 py-2">
              <div className="font-bold text-text-main text-base">
                Không tìm thấy hồ sơ hàng lỗi nào
              </div>
              <div className="text-xs text-text-secondary">
                Không có dữ liệu phù hợp với điều kiện tìm kiếm hoặc bộ lọc hiện tại.
              </div>
            </div>
          }
          action={
            onClearFilters && (
              <Button
                variant="primary"
                size="md"
                onClick={onClearFilters}
                leftIcon={<InboxOutlined />}
              >
                Xoá bộ lọc và xem tất cả
              </Button>
            )
          }
        />
      </Card>
    );
  }

  return (
    <Card className="border-border-divider shadow-xs p-0 overflow-hidden">
      <Table
        dataSource={goods}
        columns={columns}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) => `${range[0]}-${range[1]} của ${total} hồ sơ`,
        }}
        onRow={(record) => ({
          onClick: () => navigate(`/defective-goods/${record.id}`),
          className: 'cursor-pointer hover:bg-brand-light/20 transition-colors',
        })}
        scroll={{ x: 1100 }}
      />
    </Card>
  );
};

