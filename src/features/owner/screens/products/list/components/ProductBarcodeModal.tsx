import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined, BarcodeOutlined, QrcodeOutlined } from '@ant-design/icons';
import { Button, Dialog, Input } from '@shared/ui';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductBarcodeModalProps {
  open: boolean;
  onClose: () => void;
  scannedBarcode: string;
  setScannedBarcode: (val: string) => void;
  scanResultProduct: TileProductDetail | null;
  onSearch: (code: string) => void;
}

export const ProductBarcodeModal: React.FC<ProductBarcodeModalProps> = React.memo(
  ({
    open,
    onClose,
    scannedBarcode,
    setScannedBarcode,
    scanResultProduct,
    onSearch,
  }) => {
    const navigate = useNavigate();

    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Quét Barcode / Mã Vạch Sản Phẩm"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            {scanResultProduct && (
              <Button
                variant="primary"
                onClick={() => {
                  onClose();
                  navigate(`/products/${scanResultProduct.id}`);
                }}
                rightIcon={<ArrowRightOutlined />}
              >
                Mở chi tiết sản phẩm
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          {/* Simulated Scanner Viewfinder */}
          <div className="relative h-44 rounded-xl bg-slate-900 border-2 border-dashed border-brand/50 flex flex-col items-center justify-center overflow-hidden">
            <div className="w-56 h-28 border-2 border-brand rounded-lg relative flex items-center justify-center">
              {/* Laser animation bar */}
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-status-error shadow-[0_0_8px_#ef4444]" />
              <QrcodeOutlined className="text-4xl text-white/30" />
            </div>
            <p className="mt-2 text-white/70 text-[11px]">
              Đang giả lập camera quét mã vạch (EAN-13, GS1)
            </p>
          </div>

          {/* Quick Input Barcode */}
          <div className="space-y-1.5">
            <label className="font-semibold text-text-main">
              Hoặc nhập mã vạch EAN-13 / SKU bằng bàn phím hoặc súng quét:
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="Nhập mã barcode (VD: 893500123456 hoặc GK-PRI-600600-A1-01)..."
                value={scannedBarcode}
                onChange={(e) => setScannedBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSearch(scannedBarcode);
                }}
                prefix={<BarcodeOutlined className="text-text-muted" />}
              />
              <Button variant="primary" onClick={() => onSearch(scannedBarcode)}>
                Tra cứu
              </Button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span>Mã mẫu thử nghiệm:</span>
              <Button
                variant="link"
                size="sm"
                className="h-auto! min-h-0! p-0! font-mono text-[11px] underline"
                onClick={() => onSearch('893500123456')}
              >
                893500123456
              </Button>
              <span>&bull;</span>
              <Button
                variant="link"
                size="sm"
                className="h-auto! min-h-0! p-0! font-mono text-[11px] underline"
                onClick={() => onSearch('893500123458')}
              >
                893500123458
              </Button>
            </div>
          </div>

          {/* Scan result display */}
          {scanResultProduct && (
            <div className="p-3 bg-brand-light rounded-xl border border-brand/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-brand">Đã tìm thấy sản phẩm!</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white text-brand border border-brand/20">
                  Loại {scanResultProduct.grade}
                </span>
              </div>
              <div className="font-semibold text-text-main text-sm">{scanResultProduct.name}</div>
              <div className="text-xs text-text-secondary flex justify-between">
                <span>
                  SKU: <strong className="font-mono">{scanResultProduct.sku}</strong>
                </span>
                <span>
                  Tồn khả dụng: <strong>{scanResultProduct.currentStockSqm.toLocaleString()} m²</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </Dialog>
    );
  },
);

ProductBarcodeModal.displayName = 'ProductBarcodeModal';
