import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ClearOutlined, EyeOutlined, FilterOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Empty, Form, PageContainer, PageHeader, Input, Select, Table, Tabs, Tag } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { type WorkflowDocument, useWorkflowListQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowFilterFields } from './components/WorkflowFilterFields';
import { workflowStatuses } from './workflowStatuses';
import { errorText, paths, status, statusColor, titles, createLabels, recordNames, type Resource } from '../workflow-ui';
import { formatDateTimeVi } from '@shared/lib/format';
import { isSalesRouteVisible } from '@config/salesVisibility';

const filterFields = ['status', 'warehouseId', 'supplierId', 'sourceKind', 'lotId', 'locationId', 'ownerPartyId', 'hasEvidence', 'unresolvedOnly', 'disposition'];

export function WorkflowListPage({ resource }: { resource: Resource }) {
  const [filterForm] = Form.useForm();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const optionQuery = useWorkflowOptionsQuery();
  const [params, setParams] = useSearchParams();
  const searchTerm = params.get('q') ?? '';
  const debouncedSearch = useDebounce(searchTerm.trim(), 300);
  const search = searchTerm.trim() ? debouncedSearch : '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const filters: Record<string, string> = {};
  for (const field of filterFields) {
    const value = params.get(field);
    if (value) filters[field] = value;
  }
  useEffect(() => {
    filterForm.setFieldsValue(Object.fromEntries(filterFields.map(field => [field, params.get(field) ?? undefined])));
  }, [filterForm, params]);
  const update = (changes: Record<string, string | undefined>, replace = false) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace });
  };
  const detailPath = (row: WorkflowDocument) => {
    const path = `${paths[resource]}/${row._id}`;
    return params.size ? path + '?' + new URLSearchParams({ queue: params.toString() }) : path;
  };
  const canResetFilters = Boolean(searchTerm.trim() || Object.keys(filters).length);
  const query = useWorkflowListQuery({ resource, page, filters, ...(search && { search }) });
  const lastPage = query.currentData && Math.max(1, Math.ceil(query.currentData.total / 25));
  useEffect(() => {
    if (query.isFetching || !lastPage || page <= lastPage) return;
    const next = new URLSearchParams(params);
    if (lastPage === 1) next.delete('page');
    else next.set('page', String(lastPage));
    setParams(next, { replace: true });
  }, [lastPage, page, params, query.isFetching, setParams]);
  const createPermission =
    resource === 'customer-returns'
      ? 'customer_return:create'
      : resource === 'defects'
        ? 'defect:create'
        : resource === 'supplier-returns'
          ? 'supplier_return:create'
          : 'customer_return:inspect';
  const create = optionQuery.data?.permissions.includes(createPermission);
  const supplierPermissions = resource === 'supplier-returns' ? optionQuery.data?.permissions : undefined;
  const queues = [
    ...(((resource === 'customer-returns' && optionQuery.data?.permissions.includes('customer_return:review')) ||
      supplierPermissions?.includes('supplier_return:review'))
      ? [{ key: 'PENDING_APPROVAL', label: 'Chờ chủ cửa hàng duyệt' }] : []),
    ...(supplierPermissions?.includes('supplier_return:record_agreement') ? [{ key: 'AGREEMENT_PENDING', label: 'Cần xác minh thỏa thuận' }, { key: 'DISPATCHED', label: 'Chờ biên nhận NCC' }] : []),
    ...(supplierPermissions?.includes('supplier_return:dispatch') ? [{ key: 'READY', label: 'Sẵn sàng xuất trả' }] : []),
    ...(supplierPermissions?.includes('supplier_return:close') ? [{ key: 'ACKNOWLEDGED', label: 'Đã có biên nhận' }] : []),
  ];
  const selectStatus = (value: string) => {
    update({ status: value === 'ALL' ? undefined : value });
  };

  return (
    <PageContainer className="grid grid-cols-1 content-start gap-6 space-y-0!">
      <PageHeader
        title={titles[resource]}
        subtitle={resource === 'supplier-returns' ? 'Theo dõi đề nghị, từng đợt xuất trả và biên nhận của nhà cung cấp.' : undefined}
        breadcrumbItems={[{ title: 'Quản lý kho', path: '/warehouse' }, titles[resource]]}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button className="w-full sm:w-auto" variant="outline" icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => query.refetch()}>
          Làm mới
        </Button>
        {create && (
          <Button className="w-full sm:w-auto" to={`${paths[resource]}/create`} icon={<PlusOutlined aria-hidden />}>
            {createLabels[resource]}
          </Button>
        )}
        {resource === 'customer-returns' && isSalesRouteVisible('/failed-deliveries') && optionQuery.data?.permissions.includes('failed_delivery:read') && (
          <Button className="w-full sm:w-auto" to="/failed-deliveries" variant="outline">Giao thất bại</Button>
        )}
        {optionQuery.data?.permissions.includes('external_reference:read') && (
          <Button className="w-full sm:w-auto" to="/external-references" variant="outline">Tham chiếu chứng từ ngoài</Button>
        )}
        <ExcelExportButton url={"/" + resource} title={titles[resource]} params={{ limit: 25, ...filters, search: search || undefined }} disabled={query.isFetching || !!query.error} />
      </div>

      <Card title="Bộ lọc" styles={{ body: { padding: 24 } }}>
        <Form form={filterForm} initialValues={filters} layout="vertical" className="flex min-w-0 flex-col gap-4" onValuesChange={changed => update(changed)}>
          <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
            <Form.Item label={`Tìm ${recordNames[resource]}`}>
              <Input
                allowClear
                prefix={<SearchOutlined className="text-text-muted" />}
                value={searchTerm}
                onChange={(event) => {
                  update({ q: event.target.value }, true);
                }}
                placeholder={`Tìm theo mã ${recordNames[resource]} hoặc ghi chú`}
              />
            </Form.Item>
            <Form.Item name="warehouseId" label="Kho">
              <Select allowClear showSearch optionFilterProp="label" placeholder="Tất cả kho"
                loading={optionQuery.isFetching}
                options={optionQuery.data?.warehouses.map(warehouse => ({
                  value: warehouse._id,
                  label: warehouse.name || warehouse.code || warehouse._id,
                }))}
              />
            </Form.Item>
            <WorkflowFilterFields resource={resource} section="primary" />
            {['customer-returns', 'failed-deliveries'].includes(resource) && isSalesRouteVisible('/failed-deliveries') &&
              optionQuery.data?.permissions.includes('customer_return:inspect') && (
                <Form.Item label="Loại hàng quay về">
                  <Select
                    aria-label="Loại hàng quay về"
                    value={resource}
                    onChange={(value: Resource) => navigate(paths[value])}
                    options={[
                      { value: 'customer-returns', label: 'Khách đã nhận rồi trả (CR)' },
                      { value: 'failed-deliveries', label: 'Giao thất bại trước khách nhận (FD)' },
                    ]}
                    className="w-full"
                  />
                </Form.Item>
              )}
          </div>
          {resource === 'defects' && (
            <div id="workflow-more-filters" hidden={!filtersOpen}>
              <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
                <WorkflowFilterFields resource={resource} section="advanced" />
              </div>
            </div>
          )}
          {(resource === 'defects' || canResetFilters) && (
            <div className="flex flex-wrap items-center gap-2">
              {resource === 'defects' && (
                <Button variant="outline" icon={<FilterOutlined />} aria-expanded={filtersOpen} aria-controls="workflow-more-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
                  Bộ lọc khác
                </Button>
              )}
              {canResetFilters && <Button variant="ghost" icon={<ClearOutlined />} onClick={() => {
                setParams({});
              }}>Xóa bộ lọc</Button>}
            </div>
          )}
        </Form>
      </Card>
      <Card className="rounded-md border-border-divider">
        {queues.length > 0 && <div role="group" aria-label="Lọc nhanh theo công việc" className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-text-main">Việc cần xử lý</span>
          {queues.map(queue => <Button key={queue.key} variant={filters.status === queue.key ? 'primary' : 'outline'} aria-pressed={filters.status === queue.key} onClick={() => selectStatus(queue.key)}>{queue.label}</Button>)}
        </div>}
        <Tabs className="status-tabs-wrap"
          activeKey={filters.status || 'ALL'}
          onChange={selectStatus}
          items={[{ key: 'ALL', label: 'Tất cả' }, ...workflowStatuses[resource].map((value) => ({ key: value, label: status(value) }))]}
        />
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
          scroll={{ x: 'max-content' }}
          rowKey="_id"
          loading={query.isFetching}
          dataSource={query.currentData?.items || []}
          locale={{
            emptyText: (
              <Empty
                description={
                  search || Object.keys(filters).length
                    ? `Không có ${recordNames[resource]} khớp tìm kiếm và bộ lọc.`
                    : create ? `Chưa có ${recordNames[resource]}. Chọn ${createLabels[resource]} để bắt đầu.` : `Chưa có ${recordNames[resource]}.`
                }
              >
                {/* Empty state carries the create action so the next step is one click away (25/11/2026). */}
                {create && !search && !Object.keys(filters).length && (
                  <Button variant="primary" leftIcon={<PlusOutlined aria-hidden="true" />} onClick={() => navigate(`${paths[resource]}/create`)}>{createLabels[resource]}</Button>
                )}
              </Empty>
            ),
          }}
          pagination={{
            current: page,
            total: query.currentData?.total || 0,
            pageSize: 25,
            onChange: next => update({ page: next > 1 ? String(next) : undefined }),
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} bản ghi`,
          }}
          columns={[
            {
              title: `Mã ${recordNames[resource]}`,
              dataIndex: 'documentNo',
              render: (text: string, row: WorkflowDocument) => (
                <Link to={detailPath(row)} className="font-semibold text-brand hover:underline">
                  {text}
                </Link>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'workflowStatus',
              render: (s: string) => <Tag color={statusColor(s)}>{status(s)}</Tag>,
            },
            {
              title: 'Ngày tạo',
              dataIndex: 'createdAt',
              render: (s: string) => (s ? formatDateTimeVi(s) : '—'),
            },
            { title: 'Ghi chú', dataIndex: 'note' },
            {
              title: 'Thao tác',
              key: 'action',
              render: (_, row: WorkflowDocument) => (
                <Button to={detailPath(row)} variant="link" icon={<EyeOutlined aria-hidden />} size="small">
                  Chi tiết
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
