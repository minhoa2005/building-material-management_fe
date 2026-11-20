import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  ClearOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  EmptyState,
  Input,
  PageContainer,
  PageHeader,
  Table,
  TableSkeleton,
  Tabs,
  Tag,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { useCurrentRole } from "@shared/hooks";
import { useDebounce } from "@shared/hooks/useDebounce";
import {
  workflowStatusMeta,
  decisionMeta,
  formatDate,
  formatDecimalNumber,
} from "../components/replenishmentUtils";
import { useGetReplenishmentsQuery } from "@features/replenishments/api/replenishmentsApi";
import type {
  ReplenishmentListItem,
  ReplenishmentWorkflowStatus,
  ReplenishmentApprovalDecision,
} from "@features/replenishments/replenishmentTypes";

export const ReplenishmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const [searchParams, setSearchParams] = useSearchParams();

  // Default tab based on role
  const isAccountant = role === "accountant";
  const defaultTab = isAccountant ? "approved" : "all";
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get("status") || defaultTab;
  });

  // Pagination & filter state
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const debouncedSearch = useDebounce(searchTerm.trim(), 300);
  const effectiveSearch = searchTerm.trim() ? debouncedSearch : "";
  const [decisionFilter, setDecisionFilter] = useState<
    ReplenishmentApprovalDecision | "ALL"
  >("ALL");
  const [createdFrom, setCreatedFrom] = useState<string>("");
  const [createdTo, setCreatedTo] = useState<string>("");

  // Map tab key to backend workflowStatus
  const statusParam: ReplenishmentWorkflowStatus | undefined = useMemo(() => {
    switch (activeTab) {
      case "submitted":
      case "pending":
        return "SUBMITTED";
      case "approved":
        return "APPROVED";
      case "revision_required":
        return "REVISION_REQUIRED";
      case "rejected":
        return "REJECTED";
      case "draft":
        return "DRAFT";
      case "all":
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

    if (effectiveSearch) {
      params.search = effectiveSearch;
    }
    if (statusParam) {
      params.status = statusParam;
    }
    if (decisionFilter !== "ALL") {
      params.approvalDecision = decisionFilter;
    }
    if (createdFrom) {
      params.createdFrom = createdFrom;
    }
    if (createdTo) {
      params.createdTo = createdTo;
    }

    return params;
  }, [
    page,
    limit,
    effectiveSearch,
    statusParam,
    decisionFilter,
    createdFrom,
    createdTo,
  ]);

  // Fetch data with RTK Query
  const { data, isLoading, isFetching, error, refetch } =
    useGetReplenishmentsQuery(queryArgs);

  const items = data?.data?.items || [];
  const total = data?.data?.total || 0;

  const handleClearFilters = () => {
    setSearchTerm("");
    setDecisionFilter("ALL");
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
  };

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key === "all") next.delete("status");
      else next.set("status", key);
      return next;
    });
  };

  // Table columns definition
  const columns: ColumnsType<ReplenishmentListItem> = [
    {
      title: "Mã yêu cầu",
      dataIndex: "documentNo",
      key: "documentNo",
      width: 220,
      render: (_, record) => (
        <div className="flex flex-col min-w-0 pr-2">
          <Link
            to={`/replenishments/${record.id}`}
            className="text-left font-bold text-brand hover:underline cursor-pointer inline-flex items-center flex-wrap gap-1 max-w-full"
          >
            <span className="break-words text-(length:--font-size-md)">{record.documentNo}</span>
          </Link>
          <span className="text-(length:--font-size-xs) text-text-secondary mt-0.5 tabular-nums">
            {formatDate(record.createdAt)}
          </span>
        </div>
      ),
    },
    {
      title: "Kho nhận",
      dataIndex: "warehouse",
      key: "warehouse",
      width: 170,
      render: (_, record) => (
        <div className="min-w-0 pr-2">
          <div className="font-medium text-text-main text-(length:--font-size-md) break-words">
            {record.warehouse?.name || "Kho chưa đặt tên"}
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary mt-0.5 break-words">
            {record.warehouse?.code || record.warehouse?.id}
          </div>
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "workflowStatus",
      key: "workflowStatus",
      width: 130,
      render: (status: ReplenishmentWorkflowStatus) => {
        const meta = workflowStatusMeta[status] || {
          label: status,
          color: "default",
        };
        return <Tag color={meta.color} className="text-(length:--font-size-sm) text-text-main!">{meta.label}</Tag>;
      },
    },
    {
      title: "Sản phẩm tóm tắt",
      key: "linePreview",
      width: 240,
      render: (_, record) => (
        <div className="min-w-0 pr-2">
          <div className="font-semibold text-text-main text-(length:--font-size-md) tabular-nums">
            {record.lineCount} dòng sản phẩm
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary mt-0.5 space-y-0.5 tabular-nums">
            {record.linePreview?.slice(0, 2).map((line) => (
              <div
                key={line.id}
                className="break-words"
                title={`${line.product.name || line.product.sku}: ${formatDecimalNumber(line.enteredQty)} ${line.enteredUom?.name || line.enteredUom?.code || ""}`}
              >
                •{" "}
                {line.product.sku && line.product.name ? (
                  <>
                    <span>{line.product.sku}</span>
                    {" - "}
                    <span className="font-medium">{line.product.name}</span>
                  </>
                ) : (
                  <span className="font-medium">
                    {line.product.name || line.product.sku}
                  </span>
                )}
                : {formatDecimalNumber(line.enteredQty)}{" "}
                {line.enteredUom?.name || line.enteredUom?.code || ""}
              </div>
            ))}
            {record.lineCount > 2 && (
              <div>
                và {record.lineCount - 2} sản phẩm khác...
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Ngày cần hàng",
      dataIndex: "neededOn",
      key: "neededOn",
      width: 120,
      render: (dateStr: string) => (
        <div className="text-(length:--font-size-md) text-text-main font-medium tabular-nums">
          {formatDate(dateStr)}
        </div>
      ),
    },
    {
      title: "Người lập",
      dataIndex: "createdBy",
      key: "createdBy",
      width: 140,
      render: (_, record) => (
        <div className="text-(length:--font-size-md) text-text-main break-words">
          {record.createdBy?.fullName || "Hệ thống"}
        </div>
      ),
    },
    {
      title: "Quyết định mới nhất",
      dataIndex: "latestDecision",
      key: "latestDecision",
      width: 150,
      render: (_, record) => {
        if (!record.latestDecision) {
          return (
            <span className="text-(length:--font-size-sm) text-text-secondary">
              Chưa xét duyệt
            </span>
          );
        }
        const dec = decisionMeta[record.latestDecision.decision] || {
          label: record.latestDecision.decision,
          color: "default",
        };
        return (
          <div className="text-(length:--font-size-sm) space-y-0.5">
            <Tag color={dec.color} className="text-(length:--font-size-sm) m-0 text-text-main!">
              {dec.label}
            </Tag>
            {record.latestDecision.decidedBy?.fullName && (
              <div className="text-text-secondary break-words mt-0.5">
                Bởi: {record.latestDecision.decidedBy.fullName}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/replenishments/${record.id}`)}
        >
          Xem
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader title="Đề nghị nhập hàng" />

      {/* Top Row: Search/Filter date on left, 2 Action buttons on right */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="w-64">
            <Input
              placeholder="Tìm theo số đề nghị..."
              prefix={<SearchOutlined className="text-text-muted" />}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              allowClear
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-text-muted">Từ ngày:</span>
            <Input
              type="date"
              value={createdFrom}
              onChange={(e) => {
                setCreatedFrom(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
            <span className="text-sm text-text-muted">Đến:</span>
            <Input
              type="date"
              value={createdTo}
              onChange={(e) => {
                setCreatedTo(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
          </div>

          {(searchTerm ||
            effectiveSearch ||
            decisionFilter !== "ALL" ||
            createdFrom ||
            createdTo) && (
            <Button
              type="text"
              danger
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              size="small"
            >
              Xóa lọc
            </Button>
          )}
        </div>

        {/* 2 Action Buttons on the right */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
            loading={isFetching}
          >
            Làm mới
          </Button>
          {(role === 'warehouse' || role === 'sales') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate("/replenishments/create")}
            >
              Tạo mới
            </Button>
          )}
          <ExcelExportButton url="/replenishments" title="Yeu cau bo sung" params={queryArgs} disabled={!!error || isFetching} />
        </div>
      </div>

      {/* Main card with status tabs and table */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
        {/* Status navigation tabs */}
        <Tabs
          activeKey={activeTab}
          className="[&_.ant-tabs-nav]:mb-0"
          onChange={handleTabChange}
          items={[
            { key: "all", label: "Tất cả" },
            { key: "submitted", label: "Chờ duyệt" },
            { key: "approved", label: "Đã duyệt" },
            { key: "revision_required", label: "Yêu cầu sửa" },
            { key: "rejected", label: "Từ chối" },
            { key: "draft", label: "Bản nháp" },
          ]}
        />

        {/* Error notice */}
        {error && (
          <Alert
            type="error"
            showIcon
            message="Không thể tải danh sách đề nghị nhập hàng"
            description={
              "status" in error
                ? "Không tải được dữ liệu từ máy chủ. Vui lòng thử lại."
                : "Đã có lỗi xảy ra khi tải dữ liệu."
            }
            action={
              <Button size="small" danger icon={<ReloadOutlined />} onClick={() => refetch()}>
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
          loading={isFetching && items.length > 0}
          scroll={{ x: 1300 }}
          className="visible-table-scroll"
          pagination={{
            current: page,
            pageSize: limit,
            total: total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50"],
            showTotal: (totalCount, range) =>
              `${range[0]}-${range[1]} của ${totalCount} yêu cầu`,
            onChange: (p, l) => {
              setPage(p);
              setLimit(l);
            },
          }}
          locale={{
            emptyText: isLoading ? (
              <TableSkeleton
                rows={6}
                columns={7}
                ariaLabel="Đang tải danh sách đề nghị nhập hàng"
              />
            ) : (
              <div className="py-6">
                <EmptyState
                  description={
                    effectiveSearch ||
                    statusParam ||
                    decisionFilter !== "ALL" ||
                    createdFrom ||
                    createdTo
                      ? "Không tìm thấy kết quả phù hợp với điều kiện lọc hiện tại."
                      : "Chưa có đề nghị nhập hàng nào."
                  }
                />
              </div>
            ),
          }}
        />
      </div>
    </PageContainer>
  );
};
