import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { isDocumentKindVisible } from '@config/salesVisibility';
import { useRef, useState } from 'react';
import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  Space,
  Table,
  Tag,
} from '@shared/ui';
import {
  type LookupRow,
  useWorkflowCommandMutation,
  useWorkflowListQuery,
  useWorkflowOptionsQuery,
  useWorkflowReferenceContextQuery,
} from './api';
import { RecordPicker } from './RecordPicker';
import { quantityError } from './quantity';
import {
  EvidenceFile,
  EvidenceUpload,
  errorText,
  fileFingerprint,
  required,
  status,
  statusColor,
  type Values,
} from './workflow-ui';
import { formatDayVi } from '@shared/lib/format';

export function ExternalReferencesPage() {
  const [form] = Form.useForm<Values>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const query = useWorkflowListQuery({ resource: 'external-references', page, ...(effectiveSearch && { search: effectiveSearch }) });
  const options = useWorkflowOptionsQuery();
  const [mutate, state] = useWorkflowCommandMutation();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const [selectedLots, setSelectedLots] = useState<Record<number, LookupRow>>({});
  const documentId = Form.useWatch('documentId', form) as string | undefined;
  const kind = Form.useWatch('referenceKind', form) as string | undefined;
  const historical = kind === 'HISTORICAL_DELIVERY';
  const context = useWorkflowReferenceContextQuery(documentId || '', { skip: !documentId || historical });
  const pending = useRef({ fingerprint: '', key: '' });

  const submit = async (values: Values) => {
    setError('');
    try {
      if (historical) {
        if (!file) throw new Error('Chọn ảnh/PDF chứng minh giao hàng lịch sử.');
        const data = {
          sourceSystem: values.sourceSystem,
          referenceNo: values.referenceNo,
          referenceDate: new Date(values.referenceDate as string).toISOString(),
          correlationId: values.correlationId,
          customerName: values.customerName,
          customerPhone: values.customerPhone,
          warehouseId: values.warehouseId,
          note: values.note,
          lines: (values.lines || []).map((line, index) => {
            const lot = selectedLots[index];
            if (!lot || lot._id !== line.lotId) throw new Error('Chọn lại lô có chứng cứ cho từng dòng.');
            return {
              lotId: line.lotId,
              productId: lot.productId,
              qtyBase: line.qtyBase,
              enteredUnit: line.enteredUnit,
              baseUnitsPerUnit: line.baseUnitsPerUnit,
              ...(line.returnedQty && { returnedQty: line.returnedQty }),
            };
          }),
        };
        const fingerprint = JSON.stringify(data) + (await fileFingerprint(file));
        if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
        const body = new FormData();
        body.append('payload', JSON.stringify({ ...data, idempotencyKey: pending.current.key }));
        body.append('file', file);
        await mutate({ path: 'external-references/historical', body }).unwrap();
      } else {
        if (!context.currentData || context.isFetching || context.currentData.id !== documentId)
          throw new Error('Chờ tải phiên bản chứng từ nguồn sau khi lưu chứng cứ.');
        const data = {
          ...values,
          expectedVersion: context.currentData.version,
          referenceDate: new Date(values.referenceDate as string).toISOString(),
        };
        const fingerprint = JSON.stringify(data);
        if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
        await mutate({ path: 'external-references', body: { ...data, idempotencyKey: pending.current.key } }).unwrap();
      }
      setOpen(false);
      form.resetFields();
      setFile(undefined);
      setSelectedLots({});
      setPage(1);
      query.refetch();
    } catch (problem) {
      setError(errorText(problem));
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Tham chiếu chứng từ ngoài"
        breadcrumbItems={['Báo cáo & chứng từ', 'Tham chiếu chứng từ ngoài']}
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => query.refetch()}>
              Tải lại
            </Button>
            {options.data?.permissions.includes('external_reference:create') && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setOpen(true);
                  setError('');
                }}
              >
                Ghi tham chiếu
              </Button>
            )}
          </Space>
        }
      />
      <ExcelExportButton url="/external-references" title="Chung tu ngoai" params={{ limit: 25, search: effectiveSearch || undefined }} filterRows={rows => rows.filter(row => isDocumentKindVisible(row.referenceKind))} disabled={query.isFetching || !!query.error} />

      <Card className="rounded-md shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex-1 min-w-[280px] max-w-md">
            <Input
              aria-label="Tìm tham chiếu"
              placeholder="Tìm số chứng từ, hệ thống hoặc mã đối chiếu"
              allowClear
              prefix={<SearchOutlined className="text-text-muted" />}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {query.error && (
          <Alert
            type="error"
            showIcon
            message={errorText(query.error)}
            action={
              <Button type="default" onClick={() => query.refetch()}>
                Thử lại
              </Button>
            }
            className="mb-4"
          />
        )}

        <Table
          rowKey="_id"
          loading={query.isFetching}
          dataSource={(query.data?.items ?? []).filter(row => !('referenceKind' in row) || isDocumentKindVisible(row.referenceKind))}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: effectiveSearch ? 'Không có tham chiếu khớp từ khóa đã tìm.' : 'Chưa có tham chiếu chứng từ ngoài. Tham chiếu được ghi khi lập yêu cầu mua hàng của khách, hoàn tiền hoặc đối chiếu chứng từ từ MISA/giấy.' }}
          pagination={{
            current: page,
            pageSize: 25,
            total: query.data?.total || 0,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} bản ghi`,
          }}
          columns={[
            { title: 'Hệ thống', dataIndex: 'sourceSystem' },
            { title: 'Loại', dataIndex: 'referenceKind' },
            { title: 'Số chứng từ', dataIndex: 'referenceNo' },
            {
              title: 'Ngày chứng từ',
              dataIndex: 'referenceDate',
              render: (d: string) => (d ? formatDayVi(d) : '—'),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (s: string) => <Tag color={statusColor(s)}>{status(s)}</Tag>,
            },
          ]}
        />
      </Card>

      <Modal
        title="Ghi tham chiếu chứng từ ngoài"
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        width="min(900px, calc(100vw - 32px))"
        mask={{ closable: false }}
      >
        <div className="space-y-4">
          <Form
            form={form}
            layout="vertical"
            className="flex min-w-0 flex-col gap-6"
            initialValues={{ status: 'RECORDED', referenceKind: 'INVOICE', lines: [{}] }}
            onFinish={submit}
            scrollToFirstError
            onValuesChange={(changed) => {
              setError('');
              if ('referenceKind' in changed) {
                form.setFieldsValue({
                  documentId: undefined,
                  evidenceId: undefined,
                  lines: [{}],
                  customerName: undefined, customerPhone: undefined,
                  warehouseId: undefined,
                });
                setSelectedLots({});
                setFile(undefined);
              }
              if ('documentId' in changed) form.setFieldsValue({ evidenceId: undefined, lines: [{}] });
            }}
          >
            <Form.Item name="referenceKind" label="Loại tham chiếu" rules={required}>
              <Select
                options={[
                  'INVOICE',
                  'CREDIT_NOTE',
                  'REFUND',
                  'RECONCILIATION',
                  'HISTORICAL_DELIVERY',
                ].map((value, i) => ({
                  value,
                  label: [
                    'Hóa đơn',
                    'Điều chỉnh giảm',
                    'Tham chiếu hoàn tiền',
                    'Đối chiếu',
                    'Giao hàng lịch sử đã xác minh',
                  ][i],
                })).filter(option => isDocumentKindVisible(option.value))}
              />
            </Form.Item>
            {historical ? (
              <>
                <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                  <Form.Item name="customerName" label="Tên khách trên chứng từ lịch sử" rules={required}>
                    <Input maxLength={160} />
                  </Form.Item>
                  <Form.Item name="customerPhone" label="Điện thoại khách hàng"><Input maxLength={30} /></Form.Item>
                  <Form.Item name="warehouseId" label="Kho đối chiếu" rules={required}>
                    <Select
                      options={options.data?.warehouses.map((w) => ({
                        value: w._id,
                        label: `${w.code}, ${w.name}`,
                      }))}
                    />
                  </Form.Item>
                </div>
                <Form.Item label="Chứng cứ giao hàng lịch sử" required>
                  <EvidenceFile value={file} onChange={setFile} />
                </Form.Item>
              </>
            ) : (
              <>
                <Form.Item name="documentId" label="Chứng từ WMS nguồn" rules={required}>
                  <RecordPicker kind="documents" title="Chứng từ nguồn" />
                </Form.Item>
                {documentId && context.currentData?.canUpload && (
                  <div className="mb-4">
                    <EvidenceUpload
                      documentId={documentId}
                      onUploaded={(id) => form.setFieldValue('evidenceId', id)}
                    />
                  </div>
                )}
                <Form.Item
                  name="evidenceId"
                  label="Chứng cứ đã lưu của chứng từ nguồn"
                  rules={required}
                >
                  <RecordPicker
                    kind="evidence"
                    title="Chứng cứ"
                    filters={{ documentId }}
                    disabled={!documentId}
                  />
                </Form.Item>
                {context.error && (
                  <Alert
                    className="mb-4"
                    type="error"
                    showIcon
                    message={errorText(context.error)}
                    action={
                      <Button type="default" onClick={() => context.refetch()}>
                        Thử lại
                      </Button>
                    }
                  />
                )}
              </>
            )}
            <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
              <Form.Item name="sourceSystem" label="Hệ thống ngoài" rules={required}>
                <Input placeholder="MISA / chứng từ giấy" />
              </Form.Item>
              <Form.Item name="referenceNo" label="Số chứng từ ngoài" rules={required} extra={historical ? 'Đối chiếu số trên bản gốc và tra cứu chứng từ đã ghi trước khi xác minh.' : undefined}>
                <Input />
              </Form.Item>
              <Form.Item name="referenceDate" label="Ngày chứng từ" rules={required}>
                <Input type="date" />
              </Form.Item>
              <Form.Item name="correlationId" label="Mã đối chiếu duy nhất" rules={required}>
                <Input />
              </Form.Item>
              {!historical && (
                <>
                  <Form.Item name="sourceVersion" label="Phiên bản nguồn (nếu có)">
                    <Input />
                  </Form.Item>
                  <Form.Item name="status" label="Trạng thái" rules={required}>
                    <Select
                      options={['RECORDED', 'VERIFIED', 'DISPUTED'].map((value) => ({
                        value,
                        label: status(value),
                      }))}
                    />
                  </Form.Item>
                </>
              )}
            </div>
            <Form.List
              name="lines"
              rules={[
                {
                  validator: async (_, rows) => {
                    if (!rows?.length) throw new Error('Thêm ít nhất một dòng đối chiếu.');
                  },
                },
              ]}
            >
              {(fields, { add, remove }, { errors }) => (
                <div className="space-y-4">
                  {fields.map(({ key, name }) => (
                    <section
                      key={`${historical}-${documentId}-${key}`}
                      className="space-y-4 border-b border-card-border pb-4"
                    >
                      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                        {historical ? (
                          <Form.Item
                            name={[name, 'lotId']}
                            label="Lô lịch sử có chứng cứ"
                            rules={required}
                          >
                            <RecordPicker
                              kind="lots"
                              title="Lô hàng"
                              onSelect={(lot) => setSelectedLots((old) => ({ ...old, [name]: lot }))}
                            />
                          </Form.Item>
                        ) : (
                          <Form.Item name={[name, 'lineId']} label="Dòng nguồn" rules={required}>
                            <RecordPicker
                              kind="document-lines"
                              title="Dòng chứng từ"
                              filters={{ documentId }}
                              disabled={!documentId}
                            />
                          </Form.Item>
                        )}
                        <Form.Item
                          name={[name, 'qtyBase']}
                          label="Số lượng khớp (đơn vị gốc)"
                          rules={[
                            ...required,
                            {
                              validator: async (_, value: string) => {
                                const problem = quantityError(value);
                                if (problem) throw new Error(problem);
                              },
                            },
                          ]}
                        >
                          <Input inputMode="decimal" />
                        </Form.Item>
                        {historical && (
                          <>
                            <Form.Item
                              name={[name, 'enteredUnit']}
                              label="Đơn vị trên chứng từ lịch sử"
                              rules={required}
                            >
                              <Input />
                            </Form.Item>
                            <Form.Item
                              name={[name, 'baseUnitsPerUnit']}
                              label="Hệ số quy đổi lịch sử có chứng cứ"
                              rules={required}
                            >
                              <Input inputMode="decimal" />
                            </Form.Item>
                            <Form.Item
                              name={[name, 'returnedQty']}
                              label="Lượng đã trả trước khi nhập lịch sử"
                            >
                              <Input inputMode="decimal" placeholder="0" />
                            </Form.Item>
                          </>
                        )}
                      </div>
                      <Button
                        type="default"
                        onClick={() => {
                          remove(name);
                          setSelectedLots((old) =>
                            Object.fromEntries(
                              Object.entries(old)
                                .filter(([i]) => Number(i) !== name)
                                .map(([i, value]) => [Number(i) > name ? Number(i) - 1 : i, value])
                            )
                          );
                        }}
                      >
                        Bỏ dòng
                      </Button>
                    </section>
                  ))}
                  <Form.ErrorList errors={errors} />
                  <Button type="default" onClick={() => add({})}>
                    Thêm dòng đối chiếu
                  </Button>
                </div>
              )}
            </Form.List>
            <Form.Item name="note" label="Kết quả đối chiếu / ghi chú" rules={required}>
              <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} style={{ resize: 'none' }} />
            </Form.Item>
            {error && (
              <Alert
                className="mb-4"
                type="error"
                showIcon
                message={error}
              />
            )}
            <Button
              type="primary"
              htmlType="submit"
              className="w-full sm:w-auto sm:self-start"
              loading={state.isLoading}
              disabled={!historical && context.isFetching}
            >
              {historical ? 'Xác minh và lưu nguồn lịch sử' : 'Ghi tham chiếu'}
            </Button>
          </Form>
        </div>
      </Modal>
    </PageContainer>
  );
}
