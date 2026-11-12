import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  PageContainer,
  PageHeader,
  Select,
  Spin,
  Table,
  Typography,
  message,
} from '@shared/ui';
import { type LookupFilters, type LookupRow, useWorkflowCommandMutation, useWorkflowOptionsQuery } from './api';
import { RecordPicker, recordLabel } from './RecordPicker';
import { quantityError } from './quantity';
import { EvidenceFile, errorText, fileFingerprint, paths, required, createLabels, recordNames, titles, type Resource, type Values } from './workflow-ui';

function SourceLine({ name, filters, selected, onSelect, disabled, supplier }: { name: number; filters: LookupFilters; selected?: LookupRow; onSelect: (row: LookupRow) => void; disabled: boolean; supplier: boolean }) {
  return <section className="space-y-4 border-b border-card-border pb-4">
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      <Form.Item name={[name, supplier ? 'originLineId' : 'salesIssueLineId']} label="Dòng chứng từ nguồn" rules={required}>
        <RecordPicker kind="sources" title="Dòng nguồn" filters={filters} disabled={disabled} hint={disabled ? supplier ? 'Chọn kho, NCC và tồn nguồn trước.' : filters.purpose === 'customer-returns' ? 'Chọn kho và khách hàng trước.' : 'Chọn kho xử lý trước.' : 'Tìm theo số chứng từ, sản phẩm hoặc mã lô.'} onSelect={onSelect} />
      </Form.Item>
      <Form.Item name={[name, 'qtyBase']} label={`Số lượng đề nghị${selected?.unit ? ` (${selected.unit})` : ''}`} help={selected ? `Nguồn ${selected.qtyBase} ${selected.unit || ''} · còn đề nghị ${selected.availableQty} ${selected.unit || ''}` : 'Chọn dòng nguồn để xem đơn vị và hạn mức.'}
        rules={[...required, { validator: async (_, value: string) => { const error = quantityError(value, selected?.availableQty, false, selected?.wholeBaseUnits); if (error) throw new Error(error); } }]}><Input inputMode="decimal" disabled={!selected} /></Form.Item>
      {supplier && <Form.Item name={[name, 'defectHoldId']} label="Báo cáo hàng lỗi đang giữ hàng (nếu có)"><RecordPicker kind="holds" title="Báo cáo hàng lỗi" filters={filters} disabled={!filters.balanceId} /></Form.Item>}
      {filters.purpose === 'customer-returns' && <Form.Item name={[name, 'reason']} label="Lý do trả của dòng hàng"><Input /></Form.Item>}
    </div>
  </section>;
}
function SourceItems({ filters, disabled, supplier, selectedLines, onSelect, onRemove, draftPending }: { draftPending: { current: boolean }; filters: LookupFilters; disabled: boolean; supplier: boolean; selectedLines: Record<number, LookupRow>; onSelect: (index: number, row: LookupRow) => void; onRemove: (index: number) => void }) {
  const [draft] = Form.useForm();
  const [selected, setSelected] = useState<LookupRow>();
  const [error, setError] = useState('');
  useEffect(() => () => { draftPending.current = false; }, [draftPending]);
  return <Form.List name="lines" rules={[{ validator: async (_, lines) => { if (!lines?.length) throw new Error('Thêm ít nhất một dòng hàng vào danh sách.'); } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-4">
    <Typography.Title level={4}>Thêm hàng vào đề nghị</Typography.Title>
    <Form form={draft} component={false} layout="vertical" onValuesChange={(_, values) => { draftPending.current = Object.values(values[0] || {}).some(value => value !== undefined && value !== ''); }}>
      <SourceLine name={0} filters={filters} disabled={disabled} supplier={supplier} selected={selected} onSelect={row => { setSelected(row); draft.setFieldValue([0, 'qtyBase'], undefined); setError(''); }} />
      <Button type="default" disabled={disabled} onClick={async () => {
        try {
          const values = await draft.validateFields();
          if (!selected) return;
          if (Object.values(selectedLines).some(row => row._id === selected._id)) { setError('Dòng nguồn đã có trong danh sách. Xóa dòng cũ nếu cần thay đổi số lượng.'); return; }
          onSelect(fields.length, selected); add(values[0]); draft.resetFields(); draftPending.current = false; setSelected(undefined); setError('');
        } catch { /* Field validation shows the input to correct. */ }
      }}>Thêm vào danh sách</Button>
    </Form>
    {error && <Alert type="error" message={error} />}
    <Typography.Title level={4}>Danh sách hàng đề nghị</Typography.Title>
    <Table rowKey="key" pagination={false} scroll={{ x: 'max-content' }} dataSource={fields} locale={{ emptyText: 'Chưa có dòng hàng. Nhập thông tin phía trên rồi nhấn Thêm vào danh sách.' }} columns={[
      { title: 'Nguồn hàng', render: (_, field) => selectedLines[field.name] ? recordLabel(selectedLines[field.name]) : '—' },
      { title: 'Số lượng đề nghị', render: (_, field) => <Form.Item noStyle shouldUpdate>{({ getFieldValue }) => `${getFieldValue(['lines', field.name, 'qtyBase']) || ''} ${selectedLines[field.name]?.unit || ''}`}</Form.Item> },
      ...(!supplier && filters.purpose === 'customer-returns' ? [{ title: 'Lý do trả', render: (_: unknown, field: { name: number }) => <Form.Item noStyle shouldUpdate>{({ getFieldValue }) => getFieldValue(['lines', field.name, 'reason']) || '—'}</Form.Item> }] : []),
      { title: 'Thao tác', render: (_, field) => <Button danger onClick={() => { remove(field.name); onRemove(field.name); }}>Xóa dòng</Button> },
    ]} />
    {fields.map(field => <div key={field.key} hidden>{['originLineId', 'salesIssueLineId', 'qtyBase', 'reason', 'defectHoldId'].map(key => <Form.Item key={key} name={[field.name, key]}><Input /></Form.Item>)}</div>)}
    <Form.ErrorList errors={errors} />
  </div>}</Form.List>;
}
export function WorkflowCreatePage({ resource }: { resource: Resource }) {
  const navigate = useNavigate(); const [form] = Form.useForm<Values>(); const [file, setFile] = useState<File>();
  const query = useWorkflowOptionsQuery(); const [mutate, state] = useWorkflowCommandMutation();
  const [balance, setBalance] = useState<LookupRow>(); const [selectedLines, setSelectedLines] = useState<Record<number, LookupRow>>({});
  const [submitError, setSubmitError] = useState(''); const pending = useRef({ fingerprint: '', key: '' }); const draftPending = useRef(false);
  const warehouseId = Form.useWatch('warehouseId', form) as string | undefined;
  const customerId = Form.useWatch('customerId', form) as string | undefined;
  const supplierId = Form.useWatch('supplierId', form) as string | undefined;
  const balanceId = Form.useWatch('balanceId', form) as string | undefined;
  const sourceKind = Form.useWatch('sourceKind', form) as LookupFilters['sourceKind'] | 'MANUAL' | 'STOCKTAKE';
  const proposal = Form.useWatch('includeProposal', form) as string | undefined;
  const outcome = Form.useWatch('outcome', form) as string | undefined;
  const permission = resource === 'defects' ? 'defect:create' : resource === 'customer-returns' ? 'customer_return:create' : resource === 'supplier-returns' ? 'supplier_return:create' : 'customer_return:inspect';
  if (query.isLoading) return <Spin />;
  if (!query.data) return <Alert type="error" message={errorText(query.error)} action={<Button type="default" onClick={() => query.refetch()}>Thử lại</Button>} />;
  if (!query.data.permissions.includes(permission)) return <Alert type="warning" message="Tài khoản này không có quyền tạo chứng từ này." />;
  const filters: LookupFilters = { purpose: resource, warehouseId, customerId, supplierId, ...(resource === 'supplier-returns' && { lotId: balance?.lotId, balanceId }) };
  const resetLines = () => { form.setFieldsValue({ lines: [], sourceLineId: undefined }); setSelectedLines({}); };
  const submit = async (values: Values) => {
    setSubmitError('');
    try {
      if (draftPending.current) throw new Error('Nhấn Thêm vào danh sách để lưu dòng hàng đang nhập trước khi tạo đề nghị.');
      const fingerprint = JSON.stringify(values) + (file ? await fileFingerprint(file) : '');
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      let body: unknown;
      if (resource === 'defects') {
        if (!file) throw new Error('Chọn chứng cứ kiểm tra trước khi gửi.');
        const payload = { idempotencyKey: pending.current.key, warehouseId, balanceId, quantity: values.quantity, sourceKind, reason: values.note,
          ...(!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && { sourceLineId: values.sourceLineId }), ...(sourceKind === 'STOCKTAKE' && { stocktakeId: values.stocktakeId }),
          ...(proposal === 'yes' && sourceKind !== 'STOCKTAKE' && { disposition: { outcome: values.outcome, quantity: values.quantity, reason: values.note, ...(values.outcome !== 'SCRAP' && { targetQuality: values.targetQuality }) } }) };
        const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data;
      } else {
        const lines = (values.lines || []).map((line, index) => {
          const selected = selectedLines[index];
          if (!selected || selected._id !== (line.originLineId || line.salesIssueLineId)) throw new Error('Chọn lại dòng nguồn sau khi đổi kho hoặc đối tác.');
          return resource === 'supplier-returns' ? { originLineId: line.originLineId, balanceId, qtyBase: line.qtyBase, ...(line.defectHoldId && { defectHoldId: line.defectHoldId }) }
            : { ...(selected.sourceKind === 'HISTORICAL' ? { historicalExternalLineId: line.salesIssueLineId } : { salesIssueLineId: line.salesIssueLineId }), qtyBase: line.qtyBase, ...(resource === 'customer-returns' && { reason: line.reason || values.note }) };
        });
        const payload = { warehouseId, idempotencyKey: pending.current.key, lines, ...(resource === 'customer-returns' ? { customerId } : { note: values.note }), ...(resource === 'supplier-returns' && { supplierId }) };
        if (resource === 'failed-deliveries') { if (!file) throw new Error('Chọn chứng cứ giao thất bại trước khi gửi.'); const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data; } else body = payload;
      }
      const result = await mutate({ path: resource, body }).unwrap();
      const id = result.data?.id || result.data?.documentId || result.data?._id;
      message.success(`Đã tạo ${recordNames[resource]}`); navigate(id ? `${paths[resource]}/${id}` : paths[resource]);
    } catch (error) { setSubmitError(errorText(error)); }
  };
  return (
    <PageContainer>
      <PageHeader
        title={createLabels[resource]}
        breadcrumbItems={['Trang chủ', { title: titles[resource], path: paths[resource] }, createLabels[resource]]}
        extra={
          <Link to={paths[resource]}>
            <Button icon={<ArrowLeftOutlined />}>Về danh sách</Button>
          </Link>
        }
      />
      <Alert
        type="info"
        showIcon
        message={
          resource === 'defects'
            ? 'Ghi nhận sẽ chặn lượng nghi lỗi. Đề xuất xử lý có thể lập sau; chưa hủy hoặc đổi phẩm cấp hàng.'
            : resource === 'supplier-returns'
              ? 'Tạo đề nghị giữ chỗ lượng tồn nguồn. Hàng chỉ giảm khi ghi nhận thực xuất trả.'
              : resource === 'failed-deliveries'
                ? 'Ghi nhận phần chưa được khách nhận. Tồn và nhu cầu chỉ thay đổi khi nhập hàng thực quay về.'
                : 'Chọn nguồn khách thực nhận. Tạo đề nghị giữ hạn mức trả; chưa nhận hàng vào tồn cửa hàng.'
        }
        className="rounded-lg shadow-sm"
      />
      <Card className="rounded-lg shadow-sm">
        <Form
          form={form}
          layout="vertical"
          className="flex min-w-0 flex-col gap-6"
          onFinish={submit}
          initialValues={{ sourceKind: 'MANUAL', includeProposal: 'no', lines: [] }}
          scrollToFirstError
          onValuesChange={(changed) => {
            setSubmitError('');
            if ('warehouseId' in changed || 'customerId' in changed || 'supplierId' in changed) {
              form.setFieldsValue({ balanceId: undefined, stocktakeId: undefined });
              setBalance(undefined);
              resetLines();
            }
            if ('balanceId' in changed) {
              setBalance(undefined);
              resetLines();
              form.setFieldValue('quantity', undefined);
            }
            if ('sourceKind' in changed) form.setFieldsValue({ sourceLineId: undefined, stocktakeId: undefined });
          }}
        >
          <Typography.Title level={4} className="mb-4">
            Nguồn hàng
          </Typography.Title>
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <Form.Item name="warehouseId" label="Kho xử lý" rules={required}>
              <Select
                allowClear
                options={query.data.warehouses.map((w) => ({ value: w._id, label: `${w.code} · ${w.name}` }))}
              />
            </Form.Item>
            {resource === 'customer-returns' && (
              <Form.Item name="customerId" label="Khách hàng của đơn nguồn" rules={required}>
                <RecordPicker kind="customers" title="Khách hàng" />
              </Form.Item>
            )}
            {resource === 'supplier-returns' && (
              <Form.Item name="supplierId" label="Nhà cung cấp" rules={required}>
                <RecordPicker kind="suppliers" title="Nhà cung cấp" />
              </Form.Item>
            )}
            {['defects', 'supplier-returns'].includes(resource) && (
              <Form.Item name="balanceId" label="Hàng tồn để xử lý (theo lô và vị trí)" rules={required}>
                <RecordPicker
                  key={`${warehouseId}-${supplierId}`}
                  kind="balances"
                  title="Hàng tồn"
                  filters={{ purpose: resource, warehouseId, supplierId }}
                  disabled={!warehouseId || (resource === 'supplier-returns' && !supplierId)}
                  hint={!warehouseId ? 'Chọn kho trước.' : undefined}
                  onSelect={(row) => {
                    setBalance(row);
                    resetLines();
                    form.setFieldsValue({ quantity: undefined });
                  }}
                />
              </Form.Item>
            )}
          </div>
          {resource === 'defects' ? (
            <>
              <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                <Form.Item
                  name="quantity"
                  label={`Số lượng nghi lỗi${balance?.unit ? ` (${balance.unit})` : ''}`}
                  rules={[
                    ...required,
                    {
                      validator: async (_, value: string) => {
                        const error = quantityError(value, balance?.qtyBase, false, balance?.wholeBaseUnits);
                        if (error) throw new Error(error);
                      },
                    },
                  ]}
                >
                  <Input inputMode="decimal" disabled={!balance} />
                </Form.Item>
                <Form.Item name="sourceKind" label="Nguồn phát hiện" rules={required}>
                  <Select
                    options={['MANUAL', 'STOCKTAKE', 'RECEIPT', 'ISSUE', 'TRANSFER', 'CUSTOMER_RETURN'].map(
                      (value, i) => ({
                        value,
                        label: [
                          'Kiểm tra tại kho',
                          'Kiểm kê đang khóa',
                          'Phiếu nhập',
                          'Phiếu xuất',
                          'Nhận điều chuyển',
                          'Nhận khách trả',
                        ][i],
                      })
                    )}
                  />
                </Form.Item>
                {!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && (
                  <Form.Item name="sourceLineId" label="Dòng chứng từ nguồn cùng lô" rules={required}>
                    <RecordPicker
                      key={`${balanceId}-${sourceKind}`}
                      kind="sources"
                      title="Dòng nguồn"
                      filters={{
                        purpose: 'defects',
                        warehouseId,
                        lotId: balance?.lotId,
                        sourceKind: sourceKind as LookupFilters['sourceKind'],
                      }}
                      disabled={!balance}
                    />
                  </Form.Item>
                )}
                {sourceKind === 'STOCKTAKE' && (
                  <Form.Item name="stocktakeId" label="Phiên kiểm kê đang khóa" rules={required}>
                    <RecordPicker
                      kind="stocktakes"
                      title="Phiên kiểm kê"
                      filters={{ warehouseId, balanceId }}
                      disabled={!balanceId}
                    />
                  </Form.Item>
                )}
              </div>
              {sourceKind !== 'STOCKTAKE' && (
                <>
                  <Form.Item name="includeProposal" label="Đề xuất xử lý">
                    <Select
                      options={[
                        { value: 'no', label: 'Chỉ ghi nhận và chặn hàng; đề xuất sau' },
                        { value: 'yes', label: 'Lập đề xuất cùng báo cáo này' },
                      ]}
                    />
                  </Form.Item>
                  {proposal === 'yes' && (
                    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                      <Form.Item name="outcome" label="Hướng xử lý đề xuất" rules={required}>
                        <Select
                          options={[
                            { value: 'SCRAP', label: 'Hủy hàng' },
                            { value: 'REGRADE', label: 'Đổi phẩm cấp' },
                            { value: 'RELEASE', label: 'Giải phóng hàng' },
                          ]}
                        />
                      </Form.Item>
                      {outcome && outcome !== 'SCRAP' && (
                        <Form.Item name="targetQuality" label="Phẩm cấp đích" rules={required}>
                          <Select
                            options={['GOOD', 'DAMAGED', 'BLOCKED'].map((value) => ({
                              value,
                              label: { GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn' }[value],
                            }))}
                          />
                        </Form.Item>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <SourceItems
              draftPending={draftPending}
              key={`${warehouseId}-${customerId}-${supplierId}-${balanceId}`}
              filters={filters}
              supplier={resource === 'supplier-returns'}
              selectedLines={selectedLines}
              disabled={
                !warehouseId ||
                (resource === 'customer-returns' && !customerId) ||
                (resource === 'supplier-returns' && !balanceId)
              }
              onSelect={(index, row) => setSelectedLines((old) => ({ ...old, [index]: row }))}
              onRemove={(index) =>
                setSelectedLines((old) =>
                  Object.fromEntries(
                    Object.entries(old)
                      .filter(([i]) => Number(i) !== index)
                      .map(([i, row]) => [Number(i) > index ? Number(i) - 1 : i, row])
                  )
                )
              }
            />
          )}
          <Form.Item name="note" label="Lý do / ghi chú chung" rules={required}>
            <Input.TextArea rows={3} />
          </Form.Item>
          {['defects', 'failed-deliveries'].includes(resource) && (
            <Form.Item label="Chứng cứ" required>
              <EvidenceFile value={file} onChange={setFile} />
            </Form.Item>
          )}
          {submitError && (
            <Alert
              type="error"
              showIcon
              message={submitError}
              description="Thông tin đã nhập được giữ lại. Nếu dữ liệu nguồn đã thay đổi, mở bộ chọn để kiểm tra lại hạn mức trước khi gửi."
              className="mb-4"
            />
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              className="w-full sm:w-auto"
              type="primary"
              htmlType="submit"
              loading={state.isLoading}
            >
              {resource === 'defects'
                ? 'Ghi nhận và chặn hàng'
                : resource === 'failed-deliveries'
                  ? 'Ghi nhận giao thất bại'
                  : 'Tạo đề nghị'}
            </Button>
            <Link to={paths[resource]}>
              <Button className="w-full sm:w-auto" type="default">
                Về danh sách
              </Button>
            </Link>
          </div>
        </Form>
      </Card>
    </PageContainer>
  );
}
