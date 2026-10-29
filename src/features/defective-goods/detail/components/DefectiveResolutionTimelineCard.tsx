import React from 'react';
import {
  ClockCircleOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { getResolutionLabel, renderStatusTag } from './defectiveBadges';

export interface DefectiveResolutionTimelineCardProps {
  item: DefectiveGood;
}

export const DefectiveResolutionTimelineCard: React.FC<DefectiveResolutionTimelineCardProps> = ({
  item,
}) => {
  return (
    <Card className="border-border-divider shadow-xs p-5 space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-border-divider">
        <span className="p-1.5 rounded-lg bg-brand-light text-brand">
          <HistoryOutlined className="text-sm" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-text-main">Tiến Trình & Lịch Sử Xử Lý</h3>
          <p className="text-[11px] text-text-muted">Nhật ký các mốc thẩm định và điều phối hàng lỗi</p>
        </div>
      </div>

      <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand/20 text-xs space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-text-muted">Hướng xử lý đăng ký:</span>
          <strong className="text-brand font-semibold">
            {getResolutionLabel(item.resolution)}
          </strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-text-muted">Trạng thái hồ sơ:</span>
          {renderStatusTag(item.status)}
        </div>
        {item.resolutionNotes && (
          <div className="pt-1.5 border-t border-border-brand/20 text-[11px] text-text-secondary">
            {item.resolutionNotes}
          </div>
        )}
      </div>

      {/* Timeline items */}
      <div className="space-y-3 pt-1">
        {item.history.map((entry, index) => (
          <div key={entry.id || index} className="flex gap-3 text-xs relative group">
            {/* Timeline line */}
            {index < item.history.length - 1 && (
              <div className="absolute left-2.5 top-5 bottom-0 w-0.5 bg-border-divider" />
            )}

            <div className="relative z-10 shrink-0">
              <span className="w-5 h-5 rounded-full bg-brand-light text-brand flex items-center justify-center text-[10px] border border-border-brand/30">
                <ClockCircleOutlined />
              </span>
            </div>

            <div className="flex-1 pb-3 space-y-1">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className="font-bold text-text-main">{entry.action}</span>
                <span className="text-[10px] text-text-muted">{entry.timestamp}</span>
              </div>

              <p className="text-[11px] text-text-secondary leading-relaxed">
                {entry.description}
              </p>

              <div className="text-[10px] text-text-muted">
                Thực hiện: <strong className="text-text-main">{entry.actor}</strong> ({entry.role})
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};

