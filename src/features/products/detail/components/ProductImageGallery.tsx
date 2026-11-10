import React, { useState } from "react";
import { PictureOutlined, ZoomInOutlined } from "@ant-design/icons";
import { Image } from "@shared/ui";

export interface ProductImageGalleryProps {
  images?: string[];
  productName: string;
  className?: string;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  images = [],
  productName,
  className = "",
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Filter out empty or whitespace strings
  const validImages = images.filter((img) => Boolean(img && img.trim()));
  const hasImages = validImages.length > 0;
  const currentImage = hasImages
    ? validImages[Math.min(selectedIndex, validImages.length - 1)]
    : null;

  return (
    <div
      className={`flex flex-col gap-3 w-full max-w-[380px] mx-auto lg:max-w-none ${className}`}
    >
      {/* Khung ảnh chính 1:1 */}
      <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-border-divider bg-neutral-50 flex items-center justify-center group shadow-xs">
        {hasImages && currentImage ? (
          <>
            <img
              src={currentImage}
              alt={`${productName} - Ảnh ${selectedIndex + 1}`}
              className="w-full h-full object-cover select-none transition-transform duration-300 group-hover:scale-102"
              loading="lazy"
            />

            {/* Hover overlay for zoom preview */}
            <div
              onClick={() => setPreviewOpen(true)}
              className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
              title="Nhấn để phóng to ảnh"
            >
              <div className="px-3.5 py-2 rounded-full bg-white/95 text-text-main text-sm font-medium flex items-center gap-2 shadow-sm backdrop-blur-xs">
                <ZoomInOutlined className="text-base" />
                <span>Xem chi tiết</span>
              </div>
            </div>

            {/* Badges */}
            <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-xs font-mono font-medium tracking-tight pointer-events-none">
              {selectedIndex + 1} / {validImages.length}
            </div>

            {/* Hidden Image.PreviewGroup to trigger AntD Lightbox preview */}
            <div className="hidden">
              <Image.PreviewGroup
                preview={{
                  visible: previewOpen,
                  current: selectedIndex,
                  onChange: (current) => {
                    setSelectedIndex(current);
                  },
                  onVisibleChange: (visible) => {
                    setPreviewOpen(visible);
                  },
                }}
              >
                {validImages.map((imgUrl, idx) => (
                  <Image
                    key={idx}
                    src={imgUrl}
                    alt={`${productName} - ${idx + 1}`}
                  />
                ))}
              </Image.PreviewGroup>
            </div>
          </>
        ) : (
          /* Empty placeholder */
          <div className="flex flex-col items-center justify-center text-center p-6 text-text-muted">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 border border-border-divider/60 flex items-center justify-center mb-3">
              <PictureOutlined className="text-3xl text-text-muted/80" />
            </div>
            <span className="text-sm sm:text-base font-semibold text-text-secondary">
              Chưa có ảnh sản phẩm
            </span>
            <span className="text-xs sm:text-sm text-text-muted mt-1">
              Hình ảnh sản phẩm sẽ hiển thị tại đây
            </span>
          </div>
        )}
      </div>

      {/* Dải ảnh phụ Thumbnail bên dưới */}
      {hasImages && validImages.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 scrollbar-thin">
          {validImages.map((imgUrl, index) => {
            const isSelected = index === selectedIndex;
            return (
              <button
                key={index}
                type="button"
                onClick={() => setSelectedIndex(index)}
                className={`relative shrink-0 w-16 h-16 rounded-lg overflow-hidden border transition-all cursor-pointer focus:outline-hidden ${
                  isSelected
                    ? "border-brand ring-2 ring-brand/30 shadow-xs"
                    : "border-border-divider opacity-70 hover:opacity-100 hover:border-text-secondary"
                }`}
                title={`Xem ảnh ${index + 1}`}
              >
                <img
                  src={imgUrl}
                  alt={`Thumbnail ${index + 1}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
