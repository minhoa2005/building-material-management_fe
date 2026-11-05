import { useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import { Alert, Button, Form, Input, Select, message } from '@shared/ui';
import {
  useGetReplenishmentOptionsQuery,
  useCreateReplenishmentMutation,
  useUpdateReplenishmentMutation,
} from '../api/replenishmentsApi';
import type { CreateReplenishmentInput } from '../replenishmentTypes';
import { useGetProductsQuery, useGetProductByIdQuery } from '@features/products/api/productsApi';

interface DraftLineFormValue {
  id?: string;
  productId: string;
  conversionId: string;
  enteredQty: string;
  reasonNote: string;
}

interface DraftFormValues {
  warehouseId: string;
  neededOn: string;
  triggerReason: string;
  note?: string;
  lines: DraftLineFormValue[];
}

interface Props {
  initialData?: {
    id: string;
    version: number;
    warehouseId: string;
    neededOn: string;
    triggerReason: string;
    note?: string;
    lines: Array<{
      id?: string;
      productId: string;
      conversionId: string;
      enteredQty: string;
      reasonNote: string;
    }>;
  };
  onSaved: (result: { id: string; status: string }) => void;
  onCancel: () => void;
}

function ProductConversionSelector({
  productId,
  value,
  onChange,
}: {
  productId?: string;
  value?: string;
  onChange?: (val: string) => void;
}) {
  const { data: productRes } = useGetProductByIdQuery(productId || '', {
    skip: !productId,
  });
  const conversions = productRes?.data?.currentConversions || [];
  const baseUom = productRes?.data?.baseUom;

  return (
    <Select
      placeholder={productId ? 'Chọn quy cách đơn vị' : 'Chọn sản phẩm trước'}
      disabled={!productId}
      value={value}
      onChange={onChange}
      options={conversions.map((conv) => ({
        value: conv.id,
        label: `${conv.uom?.name || conv.uom?.code} (${conv.basePerUnit} ${baseUom?.name || 'đơn vị gốc'})`,
      }))}
    />
  );
}

export function ReplenishmentDraftEditor({ initialData, onSaved, onCancel }: Props) {
  const role = useCurrentRole();
  const isAuthorized = role === 'warehouse' || role === 'sales';
  const [form] = Form.useForm<DraftFormValues>();
  const [errorMsg, setErrorMsg] = useState('');
  const [operationKey] = useState(() => crypto.randomUUID());

  // API hooks
  const { data: optionsData, isLoading: isLoadingOptions } = useGetReplenishmentOptionsQuery({
    mode: 'CREATE',
  });
  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    isActive: true,
    limit: 100,
  });

  const [createReplenishment, { isLoading: isCreating }] = useCreateReplenishmentMutation();
  const [updateReplenishment, { isLoading: isUpdating }] = useUpdateReplenishmentMutation();
  const saving = isCreating || isUpdating;

  const warehouses = optionsData?.data?.warehouses || [];
  const products = productsData?.data?.items || [];

  const handleSave = async (submitDirectly: boolean) => {
    if (!isAuthorized || saving) return;
    setErrorMsg('');

    try {
      const values = await form.validateFields();
      if (!values.lines || values.lines.length === 0) {
        setErrorMsg('Vui lòng thêm ít nhất một dòng mặt hàng bổ sung.');
        return;
      }

      // Check duplicate product + conversion + reason
      const keys = values.lines.map((l) => `${l.productId}-${l.conversionId}-${l.reasonNote?.trim()}`);
      const duplicateIndices: number[] = [];
      const seen = new Map<string, number>();
      keys.forEach((key, index) => {
        if (seen.has(key)) {
          duplicateIndices.push(index);
          duplicateIndices.push(seen.get(key)!);
        } else {
          seen.set(key, index);
        }
      });

      if (duplicateIndices.length > 0) {
        form.setFields(
          Array.from(new Set(duplicateIndices)).map((idx) => ({
            name: ['lines', idx, 'reasonNote'],
            errors: ['Dòng này bị trùng sản phẩm, đơn vị quy đổi và lý do với dòng khác.'],
          }))
        );
        return;
      }

      if (initialData?.id) {
        // Edit flow
        const updateRes = await updateReplenishment({
          id: initialData.id,
          expectedVersion: initialData.version,
          operationKey,
          warehouseId: values.warehouseId,
          neededOn: values.neededOn,
          triggerReason: values.triggerReason.trim(),
          note: values.note?.trim(),
          lines: values.lines.map((l) => ({
            id: l.id,
            productId: l.productId,
            conversionId: l.conversionId,
            enteredQty: String(l.enteredQty),
            reasonNote: l.reasonNote.trim(),
          })),
        }).unwrap();

        message.success('Đã cập nhật yêu cầu bổ sung.');
        onSaved({ id: updateRes.data.id, status: updateRes.data.workflowStatus });
      } else {
        // Create flow
        const payload: CreateReplenishmentInput = {
          action: submitDirectly ? 'SUBMIT' : 'SAVE_DRAFT',
          creationKey: operationKey,
          warehouseId: values.warehouseId,
          neededOn: values.neededOn,
          triggerReason: values.triggerReason.trim(),
          note: values.note?.trim(),
          lines: values.lines.map((l) => ({
            productId: l.productId,
            conversionId: l.conversionId,
            enteredQty: String(l.enteredQty),
            reasonNote: l.reasonNote.trim(),
          })),
        };

        const createRes = await createReplenishment(payload).unwrap();
        message.success(
          submitDirectly
            ? 'Đã gửi duyệt yêu cầu bổ sung thành công.'
            : 'Đã lưu nháp yêu cầu bổ sung thành công.'
        );
        onSaved({ id: createRes.data.id, status: createRes.data.workflowStatus });
      }
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string; code?: string; details?: { currentVersion?: number } } };
      if (apiErr?.data?.message) {
        setErrorMsg(
          apiErr.data.code === 'ERR-CORE-409-001'
            ? `Xung đột dữ liệu: Yêu cầu đã được cập nhật lên phiên bản ${apiErr.data.details?.currentVersion}. Vui lòng tải lại trước khi sửa tiếp.`
            : apiErr.data.message
        );
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi lưu yêu cầu bổ sung.');
      }
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={
        initialData
          ? {
              warehouseId: initialData.warehouseId,
              neededOn: initialData.neededOn?.slice(0, 10),
              triggerReason: initialData.triggerReason,
              note: initialData.note,
              lines: initialData.lines,
            }
          : {
              neededOn: new Date().toISOString().slice(0, 10),
              lines: [{}],
            }
      }
      className="space-y-6"
    >
      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <div className="rounded-lg border border-border-divider bg-bg-card p-5 space-y-4">
        <h3 className="text-base font-semibold text-text-main">Thông tin yêu cầu</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Form.Item
            name="warehouseId"
            label="Kho nhận hàng"
            rules={[{ required: true, message: 'Vui lòng chọn kho nhận hàng được phân công.' }]}
          >
            <Select
              placeholder="Chọn kho nhận"
              loading={isLoadingOptions}
              options={warehouses.map((w) => ({
                value: w.id,
                label: `${w.name} (${w.code})`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="neededOn"
            label="Ngày cần hàng"
            rules={[{ required: true, message: 'Chọn ngày cần hàng (YYYY-MM-DD).' }]}
          >
            <Input type="date" />
          </Form.Item>
        </div>

        <Form.Item
          name="triggerReason"
          label="Lý do bổ sung chung"
          rules={[
            { required: true, whitespace: true, message: 'Nhập lý do tạo yêu cầu bổ sung.' },
            { max: 500, message: 'Tối đa 500 ký tự.' },
          ]}
        >
          <Input.TextArea
            rows={2}
            maxLength={500}
            showCount
            placeholder="Ví dụ: Bổ sung tồn kho an toàn phục vụ đợt bán cuối năm..."
          />
        </Form.Item>

        <Form.Item name="note" label="Ghi chú nội bộ">
          <Input.TextArea rows={2} maxLength={500} placeholder="Ghi chú giao nhận, điều phối kho (tùy chọn)..." />
        </Form.Item>
      </div>

      <div className="rounded-lg border border-border-divider bg-bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-text-main">Danh sách mặt hàng bổ sung</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Phân loại: Bổ sung thủ công (Đột xuất). Bắt buộc nhập lý do chi tiết cho từng dòng sản phẩm.
            </p>
          </div>
        </div>

        <Form.List name="lines">
          {(fields, { add, remove }) => (
            <div className="space-y-4">
              {fields.map((field, idx) => {
                return (
                  <div
                    key={field.key}
                    className="rounded-md border border-border-divider bg-bg-neutral p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-text-main">
                        Mặt hàng #{idx + 1}
                      </span>
                      {fields.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<DeleteOutlined />}
                          onClick={() => remove(field.name)}
                        >
                          Xóa dòng
                        </Button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <Form.Item
                        name={[field.name, 'productId']}
                        label="Sản phẩm"
                        rules={[{ required: true, message: 'Chọn sản phẩm.' }]}
                      >
                        <Select
                          showSearch
                          placeholder="Tìm SKU hoặc tên sản phẩm..."
                          loading={isLoadingProducts}
                          optionFilterProp="label"
                          onChange={() => {
                            // reset conversionId when product changes
                            form.setFieldValue(['lines', field.name, 'conversionId'], undefined);
                          }}
                          options={products.map((p) => ({
                            value: p.id,
                            label: `${p.sku} - ${p.name}`,
                          }))}
                        />
                      </Form.Item>

                      <Form.Item
                        shouldUpdate={(prev, cur) =>
                          prev?.lines?.[field.name]?.productId !== cur?.lines?.[field.name]?.productId
                        }
                        noStyle
                      >
                        {() => {
                          const pId = form.getFieldValue(['lines', field.name, 'productId']);
                          return (
                            <Form.Item
                              name={[field.name, 'conversionId']}
                              label="Quy cách đóng gói / Đơn vị"
                              rules={[{ required: true, message: 'Chọn đơn vị quy đổi.' }]}
                            >
                              <ProductConversionSelector productId={pId} />
                            </Form.Item>
                          );
                        }}
                      </Form.Item>

                      <Form.Item
                        name={[field.name, 'enteredQty']}
                        label="Số lượng yêu cầu"
                        rules={[
                          { required: true, message: 'Nhập số lượng.' },
                          {
                            validator: (_, val) => {
                              const num = Number(val);
                              if (isNaN(num) || num <= 0) {
                                return Promise.reject(new Error('Số lượng phải là số dương lớn hơn 0.'));
                              }
                              return Promise.resolve();
                            },
                          },
                        ]}
                      >
                        <Input
                          type="number"
                          min="0.000001"
                          step="any"
                          placeholder="Ví dụ: 50"
                          className="font-mono"
                        />
                      </Form.Item>
                    </div>

                    <Form.Item
                      name={[field.name, 'reasonNote']}
                      label="Lý do chi tiết cho dòng này"
                      rules={[
                        { required: true, whitespace: true, message: 'Bắt buộc nhập lý do riêng cho dòng sản phẩm.' },
                        { max: 300, message: 'Tối đa 300 ký tự.' },
                      ]}
                    >
                      <Input placeholder="Ví dụ: Hàng sắp hết hạn mức an toàn, khách hàng đặt trước..." />
                    </Form.Item>
                  </div>
                );
              })}

              <Button
                variant="outline"
                leftIcon={<PlusOutlined />}
                onClick={() => add({})}
              >
                Thêm dòng sản phẩm
              </Button>
            </div>
          )}
        </Form.List>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>
        <Button
          variant="outline"
          loading={saving}
          onClick={() => void handleSave(false)}
        >
          {initialData?.id ? 'Lưu thay đổi' : 'Lưu nháp'}
        </Button>
        {!initialData?.id && (
          <Button
            loading={saving}
            onClick={() => void handleSave(true)}
          >
            Gửi duyệt ngay
          </Button>
        )}
      </div>
    </Form>
  );
}
