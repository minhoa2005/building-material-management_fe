import { AuditOutlined, CloseOutlined, ReloadOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { Button, Card, DatePicker, Input, Select } from '@shared/ui';
import { FieldError } from '@shared/components/FieldError';
import type {
  DraftHeaderField,
  DraftValues,
  ReplenishmentOptionWarehouse,
} from '@shared/types/replenishments/replenishment.types';
import { vnToday } from '@shared/lib';

export interface ReplenishmentSidebarInfoProps {
  warehouses: ReplenishmentOptionWarehouse[];
  loadingOptions?: boolean;
  loadingProduct?: boolean;
  evaluating: boolean;
  saving: boolean;
  uncertain: boolean;
  isInitialData: boolean;
  /** Saving an edit of a waiting or approved request also sends it again. */
  resubmit?: boolean;
  approvedEdit?: boolean;
  values: Pick<DraftValues, DraftHeaderField>;
  errors?: Partial<Record<DraftHeaderField, string>>;
  disabled: boolean;
  onChange: (patch: Partial<Pick<DraftValues, DraftHeaderField>>) => void;
  onSave: (submit: boolean) => void;
  onCancel: () => void;
}

export const ReplenishmentSidebarInfo: React.FC<ReplenishmentSidebarInfoProps> = ({
  warehouses,
  loadingOptions = false,
  loadingProduct = false,
  evaluating,
  saving,
  uncertain,
  isInitialData,
  resubmit = false,
  approvedEdit = false,
  values,
  errors,
  disabled,
  onChange,
  onSave,
  onCancel,
}) => {
  return (
    <Card className="bg-white shadow-2xs border-border-divider">
      <div className="border-b border-border-divider pb-3 mb-4">
        <h3 className="text-base font-semibold text-text-main flex items-center gap-2">
          <AuditOutlined className="text-brand-primary" />
          <span>Thông tin yêu cầu</span>
        </h3>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="warehouseId" className="mb-1 block text-sm"><span>Kho nhận hàng</span> <span aria-hidden="true">*</span></label>
          <FieldError error={errors?.warehouseId}>{(aria) => <Select
            {...aria} id="warehouseId" aria-label="Kho nhận hàng" aria-required="true"
            status={errors?.warehouseId ? 'error' : undefined}
            className="w-full" value={values.warehouseId || undefined}
            loading={loadingOptions} disabled={disabled || isInitialData}
            placeholder="Chọn kho nhận hàng..."
            options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))}
            onChange={(warehouseId) => onChange({ warehouseId })}
          />}</FieldError>
        </div>

        <div>
          <label htmlFor="neededOn" className="mb-1 block text-sm"><span>Ngày cần hàng</span> <span aria-hidden="true">*</span></label>
          <FieldError error={errors?.neededOn}>{(aria) => <DatePicker
            {...aria} id="neededOn" aria-label="Ngày cần hàng" aria-required="true" minDate={vnToday()}
            status={errors?.neededOn ? 'error' : undefined}
            value={values.neededOn} disabled={disabled} className="w-full"
            onValueChange={(neededOn) => onChange({ neededOn })}
          />}</FieldError>
        </div>

        <div>
          <label htmlFor="triggerReason" className="mb-1 block text-sm"><span>Lý do bổ sung chung</span> <span aria-hidden="true">*</span></label>
          <FieldError error={errors?.triggerReason}>{(aria) => <Input.TextArea
            {...aria} id="triggerReason" aria-label="Lý do bổ sung chung" aria-required="true" rows={3} maxLength={200} showCount
            status={errors?.triggerReason ? 'error' : undefined}
            value={values.triggerReason} disabled={disabled}
            onChange={(event) => onChange({ triggerReason: event.target.value })}
            placeholder="Mô tả lý do bổ sung hàng cho đợt này..."
          />}</FieldError>
        </div>

        <div>
          <label htmlFor="note" className="mb-1 block text-sm">Ghi chú nội bộ</label>
          <FieldError error={errors?.note}>{(aria) => <Input.TextArea
            {...aria} id="note" rows={2} maxLength={2000}
            status={errors?.note ? 'error' : undefined}
            value={values.note ?? ''} disabled={disabled}
            onChange={(event) => onChange({ note: event.target.value })}
            placeholder="Ghi chú thêm (tùy chọn)..."
          />}</FieldError>
        </div>
      </div>

      {/* Trạng thái kiểm tra tồn kho và cảnh báo khi lưu/gửi duyệt */}
      {evaluating && (
        <div className="pt-3 border-t border-border-divider">
          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-sm bg-bg-app border border-border-divider text-(length:--font-size-sm) text-text-secondary">
            <span>Đang kiểm tra tồn kho và cảnh báo...</span>
          </div>
        </div>
      )}

      {/* Hành động chính */}
      <div className="pt-4 border-t border-border-divider space-y-3 mt-4">
        {!isInitialData && !uncertain && (
          <Button
            className="w-full justify-center bg-brand-primary text-white hover:bg-brand-primary/90"
            leftIcon={<SendOutlined />}
            disabled={evaluating || loadingProduct}
            loading={saving}
            onClick={() => onSave(true)}
          >
            Gửi duyệt
          </Button>
        )}

        <Button
          {...(isInitialData && approvedEdit
            ? {
                type: 'primary' as const,
                leftIcon: uncertain ? <ReloadOutlined /> : <SendOutlined />,
              }
            : {
                variant: 'outline' as const,
                leftIcon: uncertain ? <ReloadOutlined /> : <SaveOutlined />,
              })}
          className="w-full justify-center"
          disabled={evaluating || loadingProduct}
          loading={saving}
          onClick={() => onSave(false)}
        >
          {uncertain
            ? 'Thử lại'
            : isInitialData
            ? approvedEdit
              ? 'Lưu và gửi duyệt lại'
              : resubmit
                ? 'Lưu và gửi lại'
                : 'Lưu'
            : 'Lưu nháp'}
        </Button>

        <Button
          variant="ghost"
          className="w-full justify-center text-text-secondary hover:text-text-main"
          leftIcon={<CloseOutlined />}
          disabled={saving || uncertain}
          onClick={onCancel}
        >
          Hủy
        </Button>
      </div>
    </Card>
  );
};
