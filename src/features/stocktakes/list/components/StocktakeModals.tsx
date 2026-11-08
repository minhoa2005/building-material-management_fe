import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  AuditOutlined,
  LockOutlined,
} from '@ant-design/icons';
import {
  Button,
  Dialog,
  Input,
  Select,
  Switch,
} from '@shared/ui';
import type { StocktakeAudit } from '@features/stocktakes/types';

interface StocktakeModalsProps {
  createModalOpen: boolean;
  onCloseCreateModal: () => void;
  title: string;
  setTitle: (v: string) => void;
  warehouseName: string;
  setWarehouseName: (v: string) => void;
  type: StocktakeAudit['type'];
  setType: (v: StocktakeAudit['type']) => void;
  scope: string;
  setScope: (v: string) => void;
  cutOffTime: string;
  setCutOffTime: (v: string) => void;
  countStartDate: string;
  setCountStartDate: (v: string) => void;
  managerName: string;
  setManagerName: (v: string) => void;
  blindCount: boolean;
  setBlindCount: (v: boolean) => void;
  lockTransactions: boolean;
  setLockTransactions: (v: boolean) => void;
  warehouses: { name: string }[];
  onConfirmCreate: () => void;

  simulatorOpen: boolean;
  onCloseSimulator: () => void;
  simulatorSku: 'prime' | 'catalan';
  setSimulatorSku: (sku: 'prime' | 'catalan') => void;
  simulatedCountInput: number;
  setSimulatedCountInput: (n: number) => void;
  revealed: boolean;
  setRevealed: (b: boolean) => void;
}

export const StocktakeModals: React.FC<StocktakeModalsProps> = React.memo(({
  createModalOpen,
  onCloseCreateModal,
  title,
  setTitle,
  warehouseName,
  setWarehouseName,
  type,
  setType,
  scope,
  setScope,
  cutOffTime,
  setCutOffTime,
  countStartDate,
  setCountStartDate,
  managerName,
  setManagerName,
  blindCount,
  setBlindCount,
  lockTransactions,
  setLockTransactions,
  warehouses,
  onConfirmCreate,
  simulatorOpen,
  onCloseSimulator,
  simulatorSku,
  setSimulatorSku,
  simulatedCountInput,
  setSimulatedCountInput,
  revealed,
  setRevealed,
}) => {
  const navigate = useNavigate();
  const [titleError, setTitleError] = React.useState('');

  const handleConfirm = () => {
    if (!title.trim()) {
      setTitleError('Tên đợt kiểm kê không được để trống');
      return;
    }
    setTitleError('');
    onConfirmCreate();
  };

  return (
    <>
      {/* 1. Modal Tạo đợt kiểm kê */}
      <Dialog
        open={createModalOpen}
        onClose={onCloseCreateModal}
        title="Tạo Đợt Kiểm Kê Kho Gạch Mới"
        width={560}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={onCloseCreateModal}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirm}>
              Tạo đợt kiểm kê
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Tên đợt kiểm kê <span className="text-status-error">*</span>:
            </label>
            <Input
              value={title}
              status={titleError ? 'error' : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError('');
              }}
            />
            {titleError && (
              <span className="text-status-error text-xs mt-1 block">{titleError}</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Kho kiểm kê:</label>
              <Select
                value={warehouseName}
                onChange={(v) => setWarehouseName(v as string)}
                options={warehouses.map((w) => ({ value: w.name, label: w.name }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Hình thức kiểm kê:</label>
              <Select
                value={type}
                onChange={(v) => setType(v as StocktakeAudit['type'])}
                options={[
                  { value: 'all', label: 'Toàn bộ kho' },
                  { value: 'zone', label: 'Theo khu / vị trí kệ' },
                  { value: 'category', label: 'Theo nhóm gạch' },
                  { value: 'cycle', label: 'Kiểm kê xoay vòng' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Phạm vi kiểm kê:</label>
            <Input value={scope} onChange={(e) => setScope(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Thời điểm Cut-off:</label>
              <Input value={cutOffTime} onChange={(e) => setCutOffTime(e.target.value)} />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Ngày bắt đầu đếm:</label>
              <Input value={countStartDate} onChange={(e) => setCountStartDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Trưởng ban kiểm kê phụ trách:</label>
            <Input value={managerName} onChange={(e) => setManagerName(e.target.value)} />
          </div>

          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-text-main block">
                  Đếm mù (Ẩn số lượng sổ sách)
                </span>
                <span className="text-[11px] text-text-secondary font-medium">
                  Mặc định BẬT: Ẩn số tồn sổ sách để đảm bảo tính khách quan khi đếm
                </span>
              </div>
              <Switch checked={blindCount} onChange={(c) => setBlindCount(c)} />
            </div>

            <div className="flex items-center justify-between border-t border-border-divider/50 pt-2">
              <div>
                <span className="font-semibold text-text-main block">
                  Khóa giao dịch xuất nhập khi đếm
                </span>
                <span className="text-[11px] text-text-muted">
                  Chặn phát sinh chứng từ trong phạm vi cho tới khi hoàn tất kiểm kê
                </span>
              </div>
              <Switch checked={lockTransactions} onChange={(c) => setLockTransactions(c)} />
            </div>
          </div>
        </div>
      </Dialog>

      {/* 2. Blind Count Simulator Modal */}
      <Dialog
        open={simulatorOpen}
        onClose={onCloseSimulator}
        title="Mô Phỏng Phiếu Đếm Mù Hiện Trường"
        width={560}
        footer={
          <div className="flex justify-between items-center w-full pt-2 border-t border-border-divider">
            <span className="text-[11px] text-text-muted">Chế độ Store Owner</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onCloseSimulator}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => setRevealed(true)}
                rightIcon={<ArrowRightOutlined />}
              >
                Mở khóa đối chiếu sổ sách
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          {/* Select sample tile */}
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text-muted">Chọn mặt hàng mô phỏng:</span>
            <div className="flex gap-1.5">
              <Button
                variant={simulatorSku === 'prime' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setSimulatorSku('prime');
                  setSimulatedCountInput(48);
                  setRevealed(false);
                }}
                className="text-xs"
              >
                Prime 800×800
              </Button>
              <Button
                variant={simulatorSku === 'catalan' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setSimulatorSku('catalan');
                  setSimulatedCountInput(58);
                  setRevealed(false);
                }}
                className="text-xs"
              >
                Catalan 600×1200
              </Button>
            </div>
          </div>

          {/* Product Header Card */}
          <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-1">
            <p className="font-bold text-text-main text-sm">
              {simulatorSku === 'prime'
                ? 'Gạch Lát Nền Prime 800×800 Khắc Kim Bóng Kiếng'
                : 'Gạch Catalan Khổ Lớn Porcelain Kháng Khuẩn 600×1200'}
            </p>
            <p className="text-text-muted font-mono">
              SKU: {simulatorSku === 'prime' ? 'GK-PRI-8080-A1' : 'GK-CAT-6012-A1'} • Lô:{' '}
              <strong>{simulatorSku === 'prime' ? 'LOT-PRI-202608-B08' : 'LOT-CAT-202606-C03'}</strong> • Vị trí:{' '}
              <strong className="text-brand">{simulatorSku === 'prime' ? 'K1-A-01-02' : 'K1-B-03-01'}</strong>
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-3">
            {/* Locked book quantity */}
            <div className="flex justify-between items-center">
              <span className="text-text-muted">Số lượng sổ sách trên hệ thống:</span>
              <span className="font-mono font-bold text-brand bg-brand-light px-2.5 py-1 rounded">
                {revealed ? (
                  simulatorSku === 'prime' ? '50 hộp (96.0 m²)' : '60 hộp (86.4 m²)'
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <LockOutlined className="text-xs" /> [ẨN VÌ CHẾ ĐỘ ĐẾM MÙ]
                  </span>
                )}
              </span>
            </div>

            {/* Actual count input */}
            <div className="pt-2 border-t border-border-divider">
              <label className="block font-semibold text-text-main mb-1.5">
                Số lượng nhân viên kho đếm thực tế (hộp):
              </label>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  value={simulatedCountInput}
                  onChange={(e) => setSimulatedCountInput(Number(e.target.value))}
                  className="w-32 font-mono font-bold text-sm"
                />
                <span className="font-semibold text-text-main">hộp</span>
                <span className="text-text-muted text-[11px]">
                  (≈ {Math.round(simulatedCountInput * (simulatorSku === 'prime' ? 1.92 : 1.44) * 100) / 100} m²)
                </span>
              </div>
            </div>

            {/* Result when revealed */}
            {revealed && (
              <div className="mt-3 p-3 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error space-y-1.5">
                <div className="font-bold flex items-center justify-between text-xs">
                  <span>Kết quả so khớp đối soát:</span>
                  <span className="font-mono text-sm">
                    {simulatorSku === 'prime'
                      ? `LỆCH: ${simulatedCountInput - 50} hộp (${Math.round((simulatedCountInput - 50) * 1.92 * 100) / 100} m²)`
                      : `LỆCH: ${simulatedCountInput - 60} hộp (${Math.round((simulatedCountInput - 60) * 1.44 * 100) / 100} m²)`}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Hệ thống tự động đồng bộ sang module Điều Chỉnh Tồn Kho để Store Owner xem xét biên bản hiện trường và phê duyệt tài khoản hao hụt nứt vỡ!
                </p>
                <div className="pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onCloseSimulator();
                      navigate('/adjustments');
                    }}
                    leftIcon={<AuditOutlined />}
                    className="text-xs font-semibold bg-white"
                  >
                    Mở màn hình Điều Chỉnh Tồn Kho
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
});

StocktakeModals.displayName = 'StocktakeModals';

