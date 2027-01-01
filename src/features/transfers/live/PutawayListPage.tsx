import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { useDebounce } from '@shared/hooks/useDebounce';
import { Alert, Button, Input, Select, Table } from '@shared/ui';
import { usePutawayListQuery } from './putawayApi';

const statuses = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'OPEN', label: 'Chờ cất' },
  { value: 'PARTIAL', label: 'Đã cất một phần' },
  { value: 'CONFIRMED', label: 'Đã cất' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

export default function PutawayListPage() {
  const [params, setParams] = useSearchParams();
  const status = statuses.find(option => option.value === params.get('status'))?.value ?? 'OPEN';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounce(search.trim(), 300);
  const query = usePutawayListQuery({ status, page, limit: 20, q: q || undefined }, { refetchOnMountOrArgChange: true });
  return <PageContainer>
    <PageHeader title="Cất hàng" />
    <SectionCard title="Yêu cầu cất hàng">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Tìm theo mã sản phẩm hoặc mã phiếu nhận" placeholder="Mã sản phẩm hoặc mã phiếu nhận" allowClear maxLength={80}
          className="w-full md:max-w-xs" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
        <label htmlFor="putaway-status">Trạng thái</label>
        <Select id="putaway-status" value={status} options={statuses} popupMatchSelectWidth={false}
          onChange={value => { setParams({ status: value }); setPage(1); }} />
        <Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>Tải lại</Button>
      </div>
      {query.isError ? <Alert type="error" title="Không tải được danh sách yêu cầu cất hàng." /> :
        <Table rowKey="id" loading={query.isFetching} dataSource={query.currentData?.items ?? []}
          locale={{ emptyText: q ? 'Không tìm thấy yêu cầu khớp với mã đã nhập.' : 'Không có yêu cầu cất hàng ở trạng thái này.' }}
          pagination={{ current: page, pageSize: 20, total: query.currentData?.total ?? 0, showSizeChanger: false, onChange: setPage }}
          columns={[
            { title: 'Mã yêu cầu', render: (_, row) => <Link to={'/transfer-tasks/' + encodeURIComponent(row.id)}>{row.requirementNo ?? row.documentNo}</Link> },
            { title: 'Mục đích cất hàng', render: (_, row) => row.sourceKind === 'PURCHASE' ? 'Cất hàng nhập mua' : row.sourceKind === 'OTHER' ? 'Cất hàng nhập khác' : row.sourceKind === 'CUSTOMER_RETURN' ? 'Cất hàng khách trả' : '—' },
            { title: 'Phiếu nhận', dataIndex: 'receiptNo' },
            { title: 'Kho', dataIndex: 'warehouse' },
            { title: 'Trạng thái', render: (_, row) => statuses.find(option => option.value === row.status)?.label },
          ]} />}
    </SectionCard>
  </PageContainer>;
}
