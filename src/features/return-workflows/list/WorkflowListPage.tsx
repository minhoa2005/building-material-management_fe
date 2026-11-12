import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClearOutlined, EyeOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Empty, Form, PageContainer, PageHeader, SearchFilterInput, Select, Table, Tabs, Tag } from '@shared/ui';
import { AdvancedSearchDrawer } from '@shared/components';
import { type WorkflowDocument, useWorkflowListQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowFilterFields } from './components/WorkflowFilterFields';
import { workflowStatuses } from './workflowStatuses';
import { errorText, paths, status, statusColor, titles, createLabels, recordNames, type Resource } from '../workflow-ui';

const filterLabels: Record<string, string> = {
  supplierId: 'Nhà cung cấp', lotId: 'Lô hàng', sourceKind: 'Nguồn phát hiện',
  locationId: 'Vị trí kho', ownerPartyId: 'Chủ hàng', hasEvidence: 'Chứng cứ',
  unresolvedOnly: 'Lượng tồn đọng', disposition: 'Hướng xử lý',
};

export function WorkflowListPage({ resource }: { resource: Resource }) {
  const [filterForm] = Form.useForm();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const optionQuery = useWorkflowOptionsQuery();
  const [searchTerm, setSearchTerm] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const query = useWorkflowListQuery({ resource, page, filters, ...(search && { search }) });
  const createPermission =
    resource === 'customer-returns'
      ? 'customer_return:create'
      : resource === 'defects'
        ? 'defect:create'
        : resource === 'supplier-returns'
          ? 'supplier_return:create'
          : 'customer_return:inspect';
  const create = optionQuery.data?.permissions.includes(createPermission);

  return (
    <PageContainer className="grid grid-cols-1 content-start gap-6 space-y-0!">
      <PageHeader
        title={titles[resource]}
        breadcrumbItems={[{ title: 'Quản lý kho', path: '/warehouse' }, titles[resource]]}
        extra={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Button className="w-full sm:w-auto" variant="outline" icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => query.refetch()}>
              Tải lại
            </Button>
            {create && (
              <Link className="w-full sm:w-auto" to={`${paths[resource]}/create`}>
                <Button className="w-full sm:w-auto" type="primary" icon={<PlusOutlined />}>
                  {createLabels[resource]}
                </Button>
              </Link>
            )}
            {resource === 'customer-returns' && optionQuery.data?.permissions.includes('customer_return:inspect') && (
              <Link className="w-full sm:w-auto" to="/failed-deliveries">
                <Button className="w-full sm:w-auto" type="default">Giao thất bại</Button>
              </Link>
            )}
            {optionQuery.data?.permissions.includes('external_reference:read') && (
              <Link className="w-full sm:w-auto" to="/external-references">
                <Button className="w-full sm:w-auto" type="default">Tham chiếu chứng từ ngoài</Button>
              </Link>
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {['customer-returns', 'failed-deliveries'].includes(resource) &&
            optionQuery.data?.permissions.includes('customer_return:inspect') && (
              <Selec
                aria-label="Loại hàng quay về"
                value={resource}
                onChange={(value: Resource) => navigate(paths[value])}
                options={[
                  { value: 'customer-returns', label: 'Khách đã nhận rồi trả (CR)' },
                  { value: 'failed-deliveries', label: 'Giao thất bại trước khách nhận (FD)' },
                ]}
                className="w-full lg:w-80"
              />
            )}
          {(search || Object.keys(filters).length > 0) && (
            <Button type="text" danger icon={<ClearOutlined />} onClick={() => {
              filterForm.resetFields(); setFilters({}); setSearch(''); setSearchTerm(''); setPage(1);
            }}>Xóa bộ lọc</Button>
          )}
        </div>
        <label className="block w-full lg:w-96">
          <span className="sr-only">Tìm {recordNames[resource]}</span>
          <SearchFilterInpu
            value={searchTerm}
            onChange={(value) => {
              setSearchTerm(value);
              if (!value) { setSearch(''); setPage(1); }
            }}
            onSearch={() => { setSearch(searchTerm); setPage(1); }}
            placeholder={`Tìm theo mã ${recordNames[resource]} hoặc ghi chú`}
            onOpenFilter={() => setFiltersOpen(true)}
            hasActiveFilter={Object.keys(filters).length > 0}
            width="100%"
          />
        </label>
      </div>
      {Object.keys(filters).length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Bộ lọc đang áp dụng">
          {Object.entries(filters).map(([key, value]) => (
            <Tag key={key} closable onClose={() => {
              filterForm.setFieldValue(key, undefined);
              setFilters(({ [key]: removed, ...rest }) => { void removed; return rest; });
              setPage(1);
            }}>
              {key === 'status' ? status(value) : filterLabels[key] || key}
            </Tag>
          ))}
        </div>
      )}

      <AdvancedSearchDrawer
        title={`Lọc ${recordNames[resource]}`}
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        onApply={() => {
          const values = filterForm.getFieldsValue() as Record<string, string | undefined>;
          setFilters(Object.fromEntries(Object.entries(values).filter((entry): entry is [string, string] => !!entry[1])));
          setPage(1);
        }}
        onReset={() => { filterForm.resetFields(); setFilters({}); setPage(1); }}
      >
        <Form form={filterForm} layout="vertical">
          <WorkflowFilterFields resource={resource} />
        </Form>
      </AdvancedSearchDrawer>

      <Card className="rounded-xl border-border-divider shadow-xs">
        <Tabs
          activeKey={filters.status || 'ALL'}
          onChange={(value) => {
            const next = { ...filters };
            if (value === 'ALL') delete next.status; else next.status = value;
            filterForm.setFieldValue('status', next.status);
            setFilters(next); setPage(1);
          }}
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
          dataSource={query.data?.items || []}
          locale={{
            emptyText: (
              <Empty
                description={
                  search || Object.keys(filters).length
                    ? `Không có ${recordNames[resource]} khớp tìm kiếm và bộ lọc.`
                    : create ? `Chưa có ${recordNames[resource]}. Chọn ${createLabels[resource]} để bắt đầu.` : `Chưa có ${recordNames[resource]}.`
                }
              />
            ),
          }}
          pagination={{
            current: page,
            total: query.data?.total || 0,
            pageSize: 25,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} bản ghi`,
          }}
          columns={[
            {
              title: `Mã ${recordNames[resource]}`,
              dataIndex: 'documentNo',
              render: (text: string, row: WorkflowDocument) => (
                <Link to={`${paths[resource]}/${row._id}`} className="font-semibold text-brand hover:underline">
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
              render: (s: string) => (s ? new Date(s).toLocaleString('vi-VN') : '—'),
            },
            { title: 'Ghi chú', dataIndex: 'note' },
            {
              title: 'Thao tác',
              key: 'action',
              render: (_, row: WorkflowDocument) => (
                <Link to={`${paths[resource]}/${row._id}`}>
                  <Button type="link" icon={<EyeOutlined />} size="small">
                    Chi tiết
                  </Button>
                </Link>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
