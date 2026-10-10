import React from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Button, Dialog, message } from '@shared/ui';

export interface ProductImportModalProps {
  open: boolean;
  onClose: () => void;
  importFileChosen: boolean;
  setImportFileChosen: (val: boolean) => void;
  importActiveTab: 'valid' | 'errors';
  setImportActiveTab: (tab: 'valid' | 'errors') => void;
  onSuccess: () => void;
}

export const ProductImportModal: React.FC<ProductImportModalProps> = React.memo(
  ({
    open,
    onClose,
    importFileChosen,
    setImportFileChosen,
    importActiveTab,
    setImportActiveTab,
    onSuccess,
  }) => {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Nhập Danh Mục Sản Phẩm Từ Excel"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider w-full">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<DownloadOutlined />}
              onClick={() => message.info('Đang tải file mẫu: mau_nhap_san_pham_wmsd.xlsx')}
            >
              Tải file mẫu Excel
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!importFileChosen}
                onClick={onSuccess}
              >
                Nhập 15 dòng hợp lệ
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          <p className="text-text-secondary">
            Hệ thống sẽ đối chiếu mã SKU, phân loại phẩm cấp (A1/A2/A3), kiểm tra quy cách đóng gói và độ dày.
          </p>

          <div
            onClick={() => setImportFileChosen(true)}
            className="cursor-pointer border-2 border-dashed border-border-divider hover:border-brand rounded-xl p-5 text-center transition-colors bg-bg-neutral-pill"
          >
            <UploadOutlined className="text-2xl text-brand mb-1.5" />
            <p className="font-semibold text-text-main">
              {importFileChosen ? 'danh_sach_gach_prime_2026.xlsx' : 'Nhấn để chọn file hoặc kéo thả tệp Excel vào đây'}
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Hỗ trợ tệp .xlsx, .xls tối đa 10MB (17 dòng dữ liệu được phát hiện)
            </p>
          </div>

          {importFileChosen && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b border-border-divider pb-2">
                <Button
                  variant={importActiveTab === 'valid' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setImportActiveTab('valid')}
                  leftIcon={<CheckCircleOutlined />}
                >
                  Dữ liệu hợp lệ (15 dòng)
                </Button>
                <Button
                  variant={importActiveTab === 'errors' ? 'danger' : 'ghost'}
                  size="sm"
                  onClick={() => setImportActiveTab('errors')}
                  leftIcon={<CloseCircleOutlined />}
                  className={importActiveTab === 'errors' ? '' : 'text-status-error hover:bg-status-error/10'}
                >
                  Dòng lỗi / cảnh báo (2 dòng)
                </Button>
              </div>

              {importActiveTab === 'valid' ? (
                <div className="bg-white border border-border-divider rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between font-semibold text-text-main">
                    <span>Xem trước mẫu dữ liệu hợp lệ:</span>
                    <span className="text-brand font-mono">15/17 dòng</span>
                  </div>
                  <div className="text-[11px] text-text-secondary space-y-1">
                    <div>&bull; <strong>GK-PRI-600600-A1-09</strong>: Gạch lát Prime Vân Mây 600×600 (Hộp 4 viên = 1.44 m²)</div>
                    <div>&bull; <strong>GK-VIG-300600-A1-12</strong>: Gạch ốp Viglacera Trắng Trơn 300×600 (Hộp 8 viên = 1.44 m²)</div>
                    <div>&bull; <strong>GK-DONG-800800-A1-05</strong>: Gạch Đồng Tâm Hoàng Gia 800×800 (Hộp 3 viên = 1.92 m²)</div>
                  </div>
                </div>
              ) : (
                <div className="bg-status-error/5 border border-status-error/20 rounded-lg p-3 space-y-2">
                  <div className="flex justify-between font-semibold text-status-error">
                    <span>Chi tiết các dòng không hợp lệ:</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => message.info('Đang tải danh sách lỗi: loi_import_dong_7_14.xlsx')}
                    >
                      Tải file lỗi
                    </Button>
                  </div>
                  <div className="text-[11px] space-y-1 text-text-main">
                    <div className="p-1.5 bg-white rounded border border-status-error/20">
                      <strong>Dòng 7: SKU GK-VIG-300600-A1</strong> &bull; Lỗi: Thiếu quy cách đóng gói (Số viên/hộp = 0).
                    </div>
                    <div className="p-1.5 bg-white rounded border border-status-error/20">
                      <strong>Dòng 14: SKU GK-PRI-800800-A2</strong> &bull; Lỗi: Độ dày không hợp lệ (-9mm).
                    </div>
                  </div>
                  <p className="text-[11px] text-text-muted italic">
                    Hệ thống cho phép nạp 15 dòng hợp lệ và bỏ qua 2 dòng lỗi này để xử lý sau.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>
    );
  },
);

ProductImportModal.displayName = 'ProductImportModal';
