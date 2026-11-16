import { AuditOutlined, CloseOutlined, ReloadOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, Select } from '@shared/ui';
import { vnToday } from '@shared/lib';
import type { ReplenishmentOptionWarehouse } from '../replenishmentTypes';

export interface ReplenishmentSidebarInfoProps {
  warehouses: ReplenishmentOptionWarehouse[];
  loadingOptions?: boolean;
  evaluating: boolean;
  saving: boolean;
  uncertain: boolean;
  isInitialData: boolean;
  /** Saved neededOn (YYYY-MM-DD); an unchanged past date stays editable. */
  savedNeededOn?: string;
  onSave: (submit: boolean) => void;
  onCancel: () => void;
}

export const ReplenishmentSidebarInfo: React.FC<ReplenishmentSidebarInfoProps> = ({
  warehouses,
  loadingOptions = false,
  evaluating,
  saving,
  uncertain,
  isInitialData,
  savedNeededOn,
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
        <Form.Item
          name="warehouseId"
          label="Kho nhận hàng"
          required
          rules={[{ required: true, message: 'Chọn kho nhận hàng.' }]}
        >
          <Select
            loading={loadingOptions}
            placeholder="Chọn kho nhận hàng..."
            options={warehouses.map((w) => ({
              value: w.id,
              label: `${w.name} (${w.code})`,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="neededOn"
          label="Ngày cần hàng"
          required
          rules={[
            { required: true, message: 'Chọn ngày cần hàng.' },
            {
              validator: (_, value?: string) => value && value !== savedNeededOn && value < vnToday()
                ? Promise.reject(new Error('Ngày cần hàng không được trước hôm nay.'))
                : Promise.resolve(),
            },
          ]}
        >
          <Input type="date" min={vnToday()} />
        </Form.Item>

        <Form.Item
          name="triggerReason"
          label="Lý do bổ sung chung"
          required
          rules={[
            { required: true, whitespace: true, message: 'Nhập lý do bổ sung.' },
            { max: 200 },
          ]}
        >
          <Input.TextArea
            rows={3}
            maxLength={200}
            showCount
            placeholder="Mô tả lý do bổ sung hàng cho đợt này..."
          />
        </Form.Item>

        <Form.Item name="note" label="Ghi chú nội bộ">
          <Input.TextArea
            rows={2}
            maxLength={2000}
            placeholder="Ghi chú thêm (tùy chọn)..."
          />
        </Form.Item>
      </div>

      {/* Trạng thái tự động đánh giá nguồn */}
      {evaluating && (
        <div className="pt-3 border-t border-border-divider">
          <div className="flex items-center justify-center gap-2 py-1.5 px-3 rounded bg-[#f8f9fc] border border-border-divider text-xs text-text-secondary">
            <span className="inline-block w-2 h-2 rounded-full bg-brand-primary animate-pulse" />
            <span>Đang tự động đánh giá nguồn...</span>
          </div>
        </div>
      )}

      {/* Hành động chính */}
      <div className="pt-4 border-t border-border-divider space-y-2.5 mt-4">
        {!isInitialData && !uncertain && (
          <Button
            className="w-full justify-center bg-brand-primary text-white hover:bg-brand-primary/90"
            leftIcon={<SendOutlined />}
            disabled={evaluating}
            loading={saving}
            onClick={() => onSave(true)}
          >
            Gửi duyệt
          </Button>
        )}

        <Button
          variant="outline"
          className="w-full justify-center"
          leftIcon={uncertain ? <ReloadOutlined /> : <SaveOutlined />}
          disabled={evaluating}
          loading={saving}
          onClick={() => onSave(false)}
        >
          {uncertain
            ? 'Thử lại'
            : isInitialData
            ? 'Lưu'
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
