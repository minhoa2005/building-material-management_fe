import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileTextOutlined,
  LinkOutlined,
  ShopOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Card, Tag } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { getSourceTypeLabel } from './defectiveBadges';

export interface DefectiveSourceAndSupplierCardProps {
  item: DefectiveGood;
}

export const DefectiveSourceAndSupplierCard: React.FC<DefectiveSourceAndSupplierCardProps> = ({
  item,
}) => {
  const navigate = useNavigate();

  return (
    <Card className="border-border-divider shadow-xs p-5 space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-border-divider">
        <span className="p-1.5 rounded-lg bg-brand-light text-brand">
          <FileTextOutlined className="text-sm" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-text-main">Nguồn Phát Sinh & Đối Tác</h3>
          <p className="text-[11px] text-text-muted">Chứng từ gốc liên quan và thông tin nhà cung cấp</p>
        </div>
      </div>

      <div className="space-y-3.5 text-xs">
        {/* Nguồn phát sinh */}
        <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-text-muted">Nguồn phát sinh:</span>
            <Tag className="font-bold text-xs bg-brand-light text-brand border-border-brand/30">
              {getSourceTypeLabel(item.sourceType)}
            </Tag>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Mã chứng từ gốc:</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-text-main">{item.sourceDocCode}</span>
              {item.sourceDocLink && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate(item.sourceDocLink!)}
                  className="px-1! text-xs text-brand hover:underline"
                  title="Mở chứng từ nguồn"
                >
                  <LinkOutlined className="text-xs" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Ngày lập chứng từ:</span>
            <span className="text-text-main font-medium">{item.sourceDocDate}</span>
          </div>
        </div>

        {/* Nhà cung cấp */}
        <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
          <div className="flex items-center gap-2 text-text-main font-bold">
            <ShopOutlined className="text-brand text-xs" />
            <span>Nhà Cung Cấp Hàng Hóa</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Mã đối tác:</span>
            <span className="font-mono font-bold text-brand">{item.supplierCode}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Tên đơn vị:</span>
            <span className="font-semibold text-text-main text-right">{item.supplierName}</span>
          </div>
        </div>

        {/* KCS phát hiện */}
        <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
          <div className="flex items-center gap-2 text-text-main font-bold">
            <UserOutlined className="text-brand text-xs" />
            <span>Kiểm Định & Biên Bản KCS</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Người phát hiện:</span>
            <span className="font-semibold text-text-main">{item.inspectorName}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted">Thời điểm kiểm định:</span>
            <span className="text-text-secondary">{item.detectedAt}</span>
          </div>

          {item.notes && (
            <div className="pt-2 border-t border-border-divider text-[11px] text-text-muted leading-relaxed">
              <strong>Ghi chú:</strong> {item.notes}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};

