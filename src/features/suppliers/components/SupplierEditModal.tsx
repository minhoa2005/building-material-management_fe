import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircleOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { Alert, Button, Dialog, Form, Input, Modal, Tag, message } from '@shared/ui';
import {
  useLazyGetSupplierByIdQuery,
  useUpdateSupplierMutation,
  type ApiResponse,
  type SupplierCooperationStatus,
  type SupplierDetailItem,
  type UpdateSupplierInput,
} from '@features/suppliers/api/suppliersApi';
import {
  SUPPLIER_EMAIL_REGEX,
  SUPPLIER_FIELD_LIMITS,
  SUPPLIER_STATUS_META,
} from '@features/suppliers/constants';
import { formatDateTimeVi } from '@shared/lib/format';

export interface SupplierEditModalProps {
  supplier: SupplierDetailItem;
  onClose: () => void;
  onUpdated?: (updated: SupplierDetailItem) => void;
}

type EditFields = Pick<
  UpdateSupplierInput,
  'name' | 'taxCode' | 'contactName' | 'phone' | 'email' | 'address' | 'notes'
>;

const EDIT_FIELD_KEYS: readonly (keyof EditFields)[] = [
  'name',
  'taxCode',
  'contactName',
  'phone',
  'email',
  'address',
  'notes',
];

const STATUS_ICONS: Record<SupplierCooperationStatus, React.ReactNode> = {
  ACTIVE: <CheckCircleOutlined aria-hidden="true" />,
  SUSPENDED: <PauseCircleOutlined aria-hidden="true" />,
  TERMINATED: <LockOutlined aria-hidden="true" />,
};

function toFormValues(supplier: SupplierDetailItem): EditFields {
  return {
    name: supplier.name ?? '',
    taxCode: supplier.taxCode ?? '',
    contactName: supplier.contactName ?? '',
    phone: supplier.phone ?? '',
    email: supplier.email ?? '',
    address: supplier.address ?? '',
    notes: supplier.notes ?? '',
  };
}

function normalizeFieldValue(value?: string | null): string {
  return (value ?? '').trim();
}

export const SupplierEditModal: React.FC<SupplierEditModalProps> = ({
  supplier,
  onClose,
  onUpdated,
}) => {
  const [form] = Form.useForm<EditFields>();
  const bodyTopRef = useRef<HTMLDivElement>(null);

  const [currentSupplier, setCurrentSupplier] = useState<SupplierDetailItem>(supplier);
  const [errorMessage, setErrorMessage] = useState('');
  const [isStale, setIsStale] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const [updateSupplier, { isLoading, reset: resetMutation }] = useUpdateSupplierMutation();
  const [fetchLatestSupplier, { isFetching: isReloading }] = useLazyGetSupplierByIdQuery();

  const baselineValues = useMemo(() => toFormValues(currentSupplier), [currentSupplier]);
  const watchedValues = Form.useWatch([], form);

  const changedFieldCount = useMemo(() => {
    if (!watchedValues) return 0;
    return EDIT_FIELD_KEYS.filter(
      (key) => normalizeFieldValue(watchedValues[key]) !== normalizeFieldValue(baselineValues[key]),
    ).length;
  }, [watchedValues, baselineValues]);

  const isDirty = changedFieldCount > 0;
  const missingUpdatedAt = !currentSupplier.updatedAt;
  const statusMeta = SUPPLIER_STATUS_META[currentSupplier.status] || SUPPLIER_STATUS_META.ACTIVE;

  const scrollBodyToTop = () => {
    bodyTopRef.current?.scrollIntoView?.({ block: 'nearest' });
  };

  const handleRequestClose = () => {
    if (isLoading || isReloading) return;
    if (isDirty) {
      setConfirmCloseOpen(true);
      return;
    }
    onClose();
  };

  const handleResetToBaseline = () => {
    form.setFieldsValue(baselineValues);
    setErrorMessage('');
  };

  const handleReloadLatest = async () => {
    if (isLoading || isReloading) return;
    setErrorMessage('');

    try {
      const res = await fetchLatestSupplier(currentSupplier.id, false).unwrap();
      const latest = res.data;
      setCurrentSupplier(latest);
      setIsStale(false);
      resetMutation();
      form.setFieldsValue(toFormValues(latest));
      onUpdated?.(latest);
      message.info('Đã tải dữ liệu mới nhất của nhà cung cấp.');
    } catch (err: unknown) {
      const apiErr = err as { data?: Partial<ApiResponse<unknown>> };
      setErrorMessage(
        apiErr.data?.message || 'Không thể tải dữ liệu mới nhất. Vui lòng thử lại sau.',
      );
      scrollBodyToTop();
    }
  };

  const handleSave = async (values: EditFields) => {
    if (missingUpdatedAt || isLoading || isStale || !isDirty) return;
    setErrorMessage('');

    try {
      const res = await updateSupplier({
        id: currentSupplier.id,
        expectedUpdatedAt: currentSupplier.updatedAt,
        name: values.name.trim(),
        taxCode: values.taxCode ?? '',
        contactName: values.contactName ?? '',
        phone: values.phone ?? '',
        email: values.email ?? '',
        address: values.address ?? '',
        notes: values.notes ?? '',
      }).unwrap();

      message.success(`Đã cập nhật thông tin nhà cung cấp "${res.data.name}".`);
      onUpdated?.(res.data);
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: Partial<ApiResponse<unknown>> };
      if (apiErr.status === 409) {
        setIsStale(true);
        setErrorMessage(
          'Thông tin nhà cung cấp vừa được người khác cập nhật. Hãy tải dữ liệu mới nhất để đối chiếu trước khi lưu lại.',
        );
        scrollBodyToTop();
        return;
      }

      const fieldErrors = apiErr.data?.fieldErrors ?? [];
      const mappedFields = fieldErrors
        .filter(({ path }) => path.startsWith('body.'))
        .map(({ path, message: fieldMsg }) => ({
          name: path.slice(5) as keyof EditFields,
          errors: [fieldMsg],
        }));

      if (mappedFields.length > 0) {
        form.setFields(mappedFields);
      }

      setErrorMessage(apiErr.data?.message || 'Không thể lưu thông tin nhà cung cấp.');
      scrollBodyToTop();
    }
  };

  const modalTitle = (
    <div className="space-y-1 pr-6">
      <div className="text-base font-semibold text-text-main">Cập nhật thông tin nhà cung cấp</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-text-secondary">
        <span>
          Mã:{' '}
          <span className="font-mono font-semibold text-text-main">{currentSupplier.code}</span>
        </span>
        <Tag color={statusMeta.tagColor} icon={STATUS_ICONS[currentSupplier.status]}>
          {statusMeta.label}
        </Tag>
        <span className="tabular-nums">
          Cập nhật:{' '}
          <span className="text-text-main">
            {currentSupplier.updatedAt
              ? formatDateTimeVi(currentSupplier.updatedAt)
              : '—'}
          </span>
        </span>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open
        centered
        title={modalTitle}
        width="var(--size-modal-md)"
        mask={{ closable: !isDirty && !isLoading && !isReloading }}
        keyboard={!isLoading && !isReloading}
        closable={!isLoading && !isReloading}
        onCancel={handleRequestClose}
        styles={{
          container: { display: 'flex', flexDirection: 'column', maxHeight: '90dvh' },
          body: { overflowY: 'auto' },
          footer: { flexShrink: 0 },
        }}
        footer={
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2 text-xs">
              {isDirty ? (
                <>
                  <span className="font-medium text-text-main tabular-nums">
                    Đã chỉnh sửa {changedFieldCount} trường
                  </span>
                  <Button
                    type="link"
                    size="sm"
                    leftIcon={<UndoOutlined />}
                    disabled={isLoading || isReloading}
                    onClick={handleResetToBaseline}
                    className="!px-1"
                  >
                    Khôi phục
                  </Button>
                </>
              ) : (
                <span className="text-text-secondary">Chưa có thay đổi</span>
              )}
            </div>

            <div className="flex flex-col-reverse justify-end gap-2 md:flex-row">
              <Button
                variant="outline"
                leftIcon={<CloseOutlined />}
                disabled={isLoading || isReloading}
                onClick={handleRequestClose}
                className="w-full md:w-auto"
              >
                Hủy
              </Button>
              <Button
                type="primary"
                leftIcon={<SaveOutlined />}
                loading={isLoading}
                disabled={!isDirty || missingUpdatedAt || isStale || isReloading}
                onClick={() => form.submit()}
                className="w-full md:w-auto"
              >
                Lưu thay đổi
              </Button>
            </div>
          </div>
        }
      >
        <div ref={bodyTopRef} className="space-y-6 pt-2">
          {currentSupplier.status !== 'ACTIVE' ? (
            <Alert
              type={currentSupplier.status === 'TERMINATED' ? 'error' : 'warning'}
              showIcon
              title={`Nhà cung cấp đang ở trạng thái "${statusMeta.label}". Chỉnh sửa hồ sơ không làm thay đổi trạng thái hợp tác.`}
              description={
                currentSupplier.statusReason
                  ? `Lý do hiện tại: ${currentSupplier.statusReason}`
                  : undefined
              }
            />
          ) : null}

          {errorMessage || missingUpdatedAt ? (
            <Alert
              type="error"
              showIcon
              title={
                errorMessage ||
                'Thiếu thông tin phiên bản nhà cung cấp. Hãy tải dữ liệu mới nhất trước khi chỉnh sửa.'
              }
              action={
                isStale || missingUpdatedAt ? (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<ReloadOutlined />}
                    loading={isReloading}
                    onClick={handleReloadLatest}
                  >
                    Tải dữ liệu mới nhất
                  </Button>
                ) : undefined
              }
            />
          ) : null}

          <Form
            form={form}
            layout="vertical"
            initialValues={baselineValues}
            onFinish={handleSave}
            disabled={isLoading || isReloading}
            validateTrigger={['onBlur', 'onSubmit']}
            scrollToFirstError={{ focus: true }}
            className="space-y-6"
          >
            <section className="space-y-4">
              <h3 className="border-b border-border-divider pb-2 text-sm font-semibold text-text-main">
                Định danh &amp; Pháp lý
              </h3>

              <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
                <Form.Item
                  label="Mã nhà cung cấp"
                  extra="Mã cố định, không thể chỉnh sửa sau khi tạo."
                >
                  <Input
                    value={currentSupplier.code}
                    disabled
                    suffix={<LockOutlined aria-hidden="true" className="text-text-secondary" />}
                    className="font-mono font-semibold"
                  />
                </Form.Item>

                <Form.Item
                  name="taxCode"
                  label="Mã số thuế"
                  rules={[
                    {
                      max: SUPPLIER_FIELD_LIMITS.taxCodeMax,
                      message: `Mã số thuế tối đa ${SUPPLIER_FIELD_LIMITS.taxCodeMax} ký tự.`,
                    },
                  ]}
                >
                  <Input
                    maxLength={SUPPLIER_FIELD_LIMITS.taxCodeMax}
                    placeholder="0101234567"
                    className="font-mono tabular-nums"
                  />
                </Form.Item>

                <Form.Item
                  name="name"
                  label="Tên nhà cung cấp"
                  className="md:col-span-2"
                  rules={[
                    { required: true, whitespace: true, message: 'Vui lòng nhập tên nhà cung cấp.' },
                    {
                      max: SUPPLIER_FIELD_LIMITS.nameMax,
                      message: `Tên nhà cung cấp tối đa ${SUPPLIER_FIELD_LIMITS.nameMax} ký tự.`,
                    },
                  ]}
                >
                  <Input
                    maxLength={SUPPLIER_FIELD_LIMITS.nameMax}
                    placeholder="Công ty Cổ phần Viglacera..."
                    autoComplete="organization"
                  />
                </Form.Item>
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="border-b border-border-divider pb-2 text-sm font-semibold text-text-main">
                Liên hệ &amp; Địa chỉ
              </h3>

              <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
                <Form.Item
                  name="contactName"
                  label="Người đại diện / Liên hệ"
                  rules={[
                    {
                      max: SUPPLIER_FIELD_LIMITS.contactNameMax,
                      message: `Người liên hệ tối đa ${SUPPLIER_FIELD_LIMITS.contactNameMax} ký tự.`,
                    },
                  ]}
                >
                  <Input
                    maxLength={SUPPLIER_FIELD_LIMITS.contactNameMax}
                    placeholder="Họ tên người đại diện..."
                    autoComplete="name"
                  />
                </Form.Item>

                <Form.Item
                  name="phone"
                  label="Số điện thoại"
                  rules={[
                    {
                      max: SUPPLIER_FIELD_LIMITS.phoneMax,
                      message: `Số điện thoại tối đa ${SUPPLIER_FIELD_LIMITS.phoneMax} ký tự.`,
                    },
                  ]}
                >
                  <Input
                    maxLength={SUPPLIER_FIELD_LIMITS.phoneMax}
                    placeholder="0912 345 678"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="font-mono tabular-nums"
                  />
                </Form.Item>

                <Form.Item
                  name="email"
                  label="Email liên hệ"
                  className="md:col-span-2"
                  rules={[
                    {
                      max: SUPPLIER_FIELD_LIMITS.emailMax,
                      message: `Email tối đa ${SUPPLIER_FIELD_LIMITS.emailMax} ký tự.`,
                    },
                    {
                      validator(_, value) {
                        const trimmed = typeof value === 'string' ? value.trim() : '';
                        if (!trimmed || SUPPLIER_EMAIL_REGEX.test(trimmed)) {
                          return Promise.resolve();
                        }
                        return Promise.reject(
                          new Error('Nhập email đúng định dạng (ví dụ: lienhe@nhacungcap.vn).'),
                        );
                      },
                    },
                  ]}
                >
                  <Input
                    maxLength={SUPPLIER_FIELD_LIMITS.emailMax}
                    placeholder="contact@supplier.vn"
                    type="email"
                    autoComplete="email"
                  />
                </Form.Item>

                <Form.Item
                  name="address"
                  label="Địa chỉ trụ sở / kho"
                  className="md:col-span-2"
                  rules={[
                    {
                      max: SUPPLIER_FIELD_LIMITS.addressMax,
                      message: `Địa chỉ tối đa ${SUPPLIER_FIELD_LIMITS.addressMax} ký tự.`,
                    },
                  ]}
                >
                  <Input.TextArea
                    rows={2}
                    maxLength={SUPPLIER_FIELD_LIMITS.addressMax}
                    showCount
                    placeholder="Số nhà, đường, phường/xã, tỉnh/thành..."
                    autoComplete="street-address"
                  />
                </Form.Item>
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="border-b border-border-divider pb-2 text-sm font-semibold text-text-main">
                Ghi chú hợp tác
              </h3>

              <Form.Item
                name="notes"
                label="Ghi chú"
                extra="Các trường tùy chọn nếu xóa trắng sẽ được xóa khỏi hồ sơ khi lưu."
                rules={[
                  {
                    max: SUPPLIER_FIELD_LIMITS.notesMax,
                    message: `Ghi chú tối đa ${SUPPLIER_FIELD_LIMITS.notesMax} ký tự.`,
                  },
                ]}
              >
                <Input.TextArea
                  rows={3}
                  maxLength={SUPPLIER_FIELD_LIMITS.notesMax}
                  showCount
                  placeholder="Điều kiện giao nhận, đầu mối phụ trách hoặc lưu ý khác..."
                />
              </Form.Item>
            </section>
          </Form>
        </div>
      </Modal>

      {confirmCloseOpen ? (
        <Dialog
          open
          destroyOnHidden
          onClose={() => setConfirmCloseOpen(false)}
          title="Bỏ các thay đổi chưa lưu?"
          icon={<ExclamationCircleOutlined aria-hidden="true" className="text-status-warning" />}
          footer={
            <div className="flex flex-col-reverse justify-end gap-2 pt-2 md:flex-row">
              <Button
                variant="outline"
                onClick={() => setConfirmCloseOpen(false)}
                className="w-full md:w-auto"
              >
                Tiếp tục chỉnh sửa
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmCloseOpen(false);
                  onClose();
                }}
                className="w-full md:w-auto"
              >
                Bỏ thay đổi
              </Button>
            </div>
          }
        >
          <p className="text-sm text-text-secondary">
            Bạn đã chỉnh sửa <span className="font-semibold text-text-main">{changedFieldCount}</span>{' '}
            trường thông tin. Nếu đóng hộp thoại bây giờ, các thay đổi chưa lưu sẽ bị mất.
          </p>
        </Dialog>
      ) : null}
    </>
  );
};
