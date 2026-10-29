import React from 'react';
import { CameraOutlined, EyeOutlined } from '@ant-design/icons';
import { Card, Image } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { renderSeverityTag } from './defectiveBadges';

export interface DefectiveEvidencePhotosCardProps {
  item: DefectiveGood;
}

export const DefectiveEvidencePhotosCard: React.FC<DefectiveEvidencePhotosCardProps> = ({ item }) => {
  return (
    <Card className="border-border-divider shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border-divider">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-brand-light text-brand">
            <CameraOutlined className="text-sm" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-text-main">
              Ảnh Minh Chứng Hiện Trường ({item.photos.length} ảnh)
            </h3>
            <p className="text-[11px] text-text-muted">
              Hình ảnh chụp kiểm định thực tế khi bốc dỡ và phân loại gạch lỗi
            </p>
          </div>
        </div>
      </div>

      {item.photos.length === 0 ? (
        <div className="py-8 text-center text-text-muted text-xs bg-bg-neutral/30 rounded-xl border border-dashed border-border-divider">
          Chưa có ảnh minh chứng đính kèm trong hồ sơ này.
        </div>
      ) : (
        <Image.PreviewGroup>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {item.photos.map((photo, index) => (
              <div
                key={photo.id}
                className="group rounded-xl border border-border-divider bg-bg-neutral/20 overflow-hidden hover:border-brand/40 transition-all shadow-2xs flex flex-col"
              >
                <div className="relative aspect-4/3 overflow-hidden bg-bg-neutral flex items-center justify-center">
                  <Image
                    src={photo.url}
                    alt={photo.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    preview={{
                      cover: (
                        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
                          <EyeOutlined /> Xem ảnh phóng to
                        </div>
                      ),
                    }}
                  />
                  <div className="absolute top-2 left-2 z-10 pointer-events-none">
                    <span className="bg-black/60 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">
                      Ảnh #{index + 1}
                    </span>
                  </div>
                </div>

                <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="text-xs font-bold text-text-main leading-snug">
                        {photo.title}
                      </h4>
                      {photo.severity && renderSeverityTag(photo.severity)}
                    </div>
                    <p className="text-[11px] text-text-secondary mt-1 line-clamp-2 leading-relaxed">
                      {photo.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-border-divider text-[10px] text-text-muted flex items-center justify-between">
                    <span>Chụp bởi: <strong className="text-text-main">{photo.capturedBy}</strong></span>
                    <span>{photo.capturedAt}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Image.PreviewGroup>
      )}
    </Card>
  );
};

