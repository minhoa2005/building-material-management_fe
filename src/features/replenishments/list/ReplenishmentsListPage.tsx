import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  InfoCircleOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  EmptyState,
  Input,
  PageContainer,
  PageHeader,
  Select,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import {
  workflowStatusMeta,
  decisionMeta,
  formatDate,
  formatDecimalNumber,
} from '../components/replenishmentUtils';
import { ReplenishmentMetricCards } from './components/ReplenishmentMetricCards';
import { useGetReplenishmentsQuery } from '@features/replenishments/api/replenishmentsApi';
import type {
  ReplenishmentListItem,
  ReplenishmentWorkflowStatus,
  ReplenishmentApprovalDecision,
} from '@features/replenishments/replenishmentTypes';

export const ReplenishmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const [searchParams, setSearchParams] = useSearchParams();

  // Role scoping information
  const isOwner = role === 'owner';
  const isAccountant = role === 'accountant';
  const isSales = role === 'sales';
  const isWarehouse = role === 'warehouse';

  // Default tab based on role
  const defaultTab = isAccountant ? 'approved' : 'all';
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || defaultTab;
  });

  // Pagination & filter state
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [appliedSearch, setAppliedSearch] = useState<string>('');
  const [decisionFilter, setDecisionFilter] = useState<ReplenishmentApprovalDecision | 'ALL'>('ALL');
  const [createdFrom, setCreatedFrom] = useState<string>('');
  const [createdTo, setCreatedTo] = useState<string>('');

  // Map tab key to backend workflowStatus
  const statusParam: ReplenishmentWorkflowStatus | undefined = useMemo(() => {
    switch (activeTab) {
      case 'submitted':
      case 'pending':
        return 'SUBMITTED';
      case 'approved':
        return 'APPROVED';
      case 'revision_required':
        return 'REVISION_REQUIRED';
      case 'rejected':
        return 'REJECTED';
      case 'draft':
        return 'DRAFT';
      case 'all':
      default:
        return undefined;
    }
  }, [activeTab]);

  // Construct query arguments for backend
  const queryArgs = useMemo(() => {
    const params: {
      page: number;
      limit: number;
      search?: string;
      status?: ReplenishmentWorkflowStatus;
      approvalDecision?: ReplenishmentApprovalDecision;
      createdFrom?: string;
      createdTo?: string;
    } = {
      page,
      limit,
    };

    if (appliedSearch.trim()) {
      params.search = appliedSearch.trim();
    }
    if (statusParam) {
      params.status = statusParam;
    }
    if (decisionFilter !== 'ALL') {
      params.approvalDecision = decisionFilter;
    }
    if (createdFrom) {
      params.createdFrom = createdFrom;
    }
    if (createdTo) {
      params.createdTo = createdTo;
    }

    return params;
  }, [page, limit, appliedSearch, statusParam, decisionFilter, createdFrom, createdTo]);

  // Fetch data with RTK Query
  const { data, isLoading, isFetching, error, refetch } = useGetReplenishmentsQuery(queryArgs);

  const items = data?.data?.items || [];
  const total = data?.data?.total || 0;

  // Compute metric stats for quick overview
  const stats = useMemo(() => {
    let submittedCount = 0;
    let approvedCount = 0;
    let revisionCount = 0;
    let draftCount = 0;
    let rejectedCount = 0;

    for (const item of items) {
      if (item.workflowStatus === 'SUBMITTED') submittedCount++;
      else if (item.workflowStatus === 'APPROVED') approvedCount++;
      else if (item.workflowStatus === 'REVISION_REQUIRED') revisionCount++;
      else if (item.workflowStatus === 'DRAFT') draftCount++;
      else if (item.workflowStatus === 'REJECTED') rejectedCount++;
    }

    return {
      totalCount: total,
      submittedCount,
      approvedCount,
      revisionCount,
      draftCount,
      rejectedCount,
      pendingCount: submittedCount, // for backward-compat
    };
  }, [items, total]);

  // Handle search submit
  const handleSearch = () => {
    setPage(1);
    setAppliedSearch(searchTerm);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setAppliedSearch('');
    setDecisionFilter('ALL');
    setCreatedFrom('');
    setCreatedTo('');
    setPage(1);
  };

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key === 'all') next.delete('status');
      else next.set('status', key);
      return next;
    });
  };

  // Role scoping explanation
  const scopingMessage = useMemo(() => {
    if (isOwner) {
      return 'Chủ cửa hàng (Owner): Toàn quyền xem yêu cầu bổ sung của tất cả các kho trong hệ thống.';
    }
    if (isAccountant) {
      return 'Kế toán (Accountant): Xem các yêu cầu bổ sung trong phạm vi các kho được phân công trách nhiệm.';
    }
    if (isSales) {
      return 'Nhân viên kinh doanh (Sales): Chỉ xem các yêu cầu bổ sung do chính mình tạo tại các kho được phân công.';
    }
    if (isWarehouse) {
      return 'Nhân viên kho (Warehouse): Chỉ xem các yêu cầu bổ sung do chính mình tạo tại các kho được phân công.';
    }
    return 'Phạm vi hiển thị tuân thủ theo quyền hạn và kho được phân công của tài khoản.';
  }, [isOwner, isAccountant, isSales, isWarehouse]);

  // Table columns definition
  const columns: ColumnsType<ReplenishmentListItem> = [
    {
      title: 'Mã yêu cầu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 170,
      render: (_, record) => (
        <div className="flex flex-col">
          <button
            onClick={() => navigate(`/replenishments/${record.id}`)}
            className="text-left font-bold text-brand hover:underline cursor-pointer flex items-center gap-1.5"
          >
            <span>{record.documentNo}</span>
            <Tag color="blue" className="text-[10px] leading-tight px-1 py-0 m-0">
              v{record.version}
            </Tag>
          </button>
          <span className="text-[11px] text-text-muted mt-0.5">
            {formatDate(record.createdAt)}
          </span>
        </div>
      ),
    },
    {
      title: 'Kho nhận',
      dataIndex: 'warehouse',
      key: 'warehouse',
      width: 160,
      render: (_, record) => (
        <div>
          <div className="font-medium text-text-main text-xs">
            {record.warehouse?.name || 'Kho chưa đặt tên'}
          </div>
          <div className="text-[11px] text-text-muted font-mono">
            {record.warehouse?.code || record.warehouse?.id}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
      width: 130,
      render: (status: ReplenishmentWorkflowStatus) => {
        const meta = workflowStatusMeta[status] || {
          label: status,
          color: 'default',
        };
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Sản phẩm tóm tắt',
      key: 'linePreview',
      render: (_, record) => (
        <div className="max-w-xs">
          <div className="font-semibold text-text-main text-xs">
            {record.lineCount} dòng sản phẩm
          </div>
          <div className="text-[11px] text-text-secondary truncate mt-0.5 space-y-0.5">
            {record.linePreview?.slice(0, 2).map((line) => (
              <div key={line.id} className="truncate">
                • <span className="font-medium">{line.product.name || line.product.sku}</span>:{' '}
                {formatDecimalNumber(line.enteredQty)}{' '}
                {line.enteredUom?.name || line.enteredUom?.code || ''}
              </div>
            ))}
            {record.lineCount > 2 && (
              <div className="text-[10px] text-text-muted italic">
                và {record.lineCount - 2} sản phẩm khác...
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Ngày cần hàng',
      dataIndex: 'neededOn',
      key: 'neededOn',
      width: 130,
      render: (dateStr: string) => (
        <div className="text-xs text-text-main font-medium">{formatDate(dateStr)}</div>
      ),
    },
    {
      title: 'Người lập',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 140,
      render: (_, record) => (
        <div className="text-xs text-text-main">
          {record.createdBy?.fullName || 'Hệ thống'}
        </div>
      ),
    },
    {
      title: 'Quyết định mới nhất',
      dataIndex: 'latestDecision',
      key: 'latestDecision',
      width: 150,
      render: (_, record) => {
        if (!record.latestDecision) {
          return <span className="text-xs text-text-muted italic">Chưa xét duyệt</span>;
        }
        const dec = decisionMeta[record.latestDecision.decision] || {
          label: record.latestDecision.decision,
          color: 'default',
        };
        return (
          <div className="text-xs space-y-0.5">
            <Tag color={dec.color} className="text-[11px] m-0">
              {dec.label}
            </Tag>
            {record.latestDecision.decidedBy?.fullName && (
              <div className="text-[10px] text-text-muted truncate mt-0.5">
                Bởi: {record.latestDecision.decidedBy.fullName}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/replenishments/${record.id}`)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Yêu cầu bổ sung hàng"
        subtitle="Quản lý và theo dõi danh sách các phiếu yêu cầu bổ sung hàng tồn kho (SC-06)"
        extra={
          <div className="flex items-center gap-2">
            <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/replenishments/create')}
            >
              Tạo yêu cầu
            </Button>
          </div>
        }
      />

      {/* Scoping notice alert */}
      <div className="mb-4">
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message="Phạm vi dữ liệu"
          description={scopingMessage}
        />
      </div>

      {/* KPI Metric Cards */}
      <div className="mb-6">
        <ReplenishmentMetricCards
          stats={stats}
          activeTab={activeTab}
          onSelectTab={handleTabChange}
        />
      </div>

      {/* Main card with filters and table */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-5 space-y-4">
        {/* Status navigation tabs */}
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          items={[
            { key: 'all', label: 'Tất cả' },
            { key: 'submitted', label: 'Chờ duyệt' },
            { key: 'approved', label: 'Đã duyệt' },
            { key: 'revision_required', label: 'Yêu cầu sửa' },
            { key: 'rejected', label: 'Từ chối' },
            { key: 'draft', label: 'Bản nháp' },
          ]}
        />

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-border-divider/50">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="w-64">
              <Input
                placeholder="Tìm mã yêu cầu (RR-2026...)"
                prefix={<SearchOutlined className="text-text-muted" />}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onPressEnter={handleSearch}
                allowClear
              />
            </div>
            <Button icon={<SearchOutlined />} onClick={handleSearch}>
              Tìm kiếm
            </Button>

            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">Quyết định:</span>
              <Select
                value={decisionFilter}
                onChange={(val) => {
                  setDecisionFilter(val);
                  setPage(1);
                }}
                className="w-36"
                options={[
                  { value: 'ALL', label: 'Tất cả' },
                  { value: 'APPROVE', label: 'Đã duyệt' },
                  { value: 'REJECT', label: 'Từ chối' },
                  { value: 'REVISE', label: 'Yêu cầu sửa' },
                  { value: 'NONE', label: 'Chưa xét duyệt' },
                ]}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">Từ ngày:</span>
              <input
                type="date"
                value={createdFrom}
                onChange={(e) => {
                  setCreatedFrom(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2 text-xs border border-border-divider rounded bg-white text-text-main focus:outline-brand"
              />
              <span className="text-xs text-text-muted">Đến:</span>
              <input
                type="date"
                value={createdTo}
                onChange={(e) => {
                  setCreatedTo(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2 text-xs border border-border-divider rounded bg-white text-text-main focus:outline-brand"
              />
            </div>

            {(appliedSearch || decisionFilter !== 'ALL' || createdFrom || createdTo) && (
              <Button
                type="text"
                danger
                icon={<ClearOutlined />}
                onClick={handleClearFilters}
                size="small"
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>
        </div>

        {/* Error notice */}
        {error && (
          <Alert
            type="error"
            showIcon
            message="Không thể tải danh sách yêu cầu"
            description={
              'status' in error
                ? `Lỗi ${error.status}: ${JSON.stringify(error.data || 'Vui lòng kiểm tra lại kết nối.')}`
                : 'Đã có lỗi xảy ra khi tải dữ liệu.'
            }
            action={
              <Button size="small" danger onClick={() => refetch()}>
                Thử lại
              </Button>
            }
          />
        )}

        {/* Data Table */}
        <Table<ReplenishmentListItem>
          columns={columns}
          dataSource={items}
          rowKey="id"
          loading={isLoading || isFetching}
          pagination={{
            current: page,
            pageSize: limit,
            total: total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (totalCount, range) =>
              `${range[0]}-${range[1]} của ${totalCount} yêu cầu`,
            onChange: (p, l) => {
              setPage(p);
              setLimit(l);
            },
          }}
          locale={{
            emptyText: (
              <EmptyState
                description={
                  appliedSearch || statusParam || decisionFilter !== 'ALL'
                    ? 'Không tìm thấy kết quả phù hợp với điều kiện lọc hiện tại.'
                    : 'Chưa có yêu cầu bổ sung nào được lập trong phạm vi quyền hạn của bạn.'
                }
              />
            ),
          }}
        />
      </div>
    </PageContainer>
  );
};

