import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { formatCartons } from "@shared/components/CartonQtyInput";
import { cartonLabel, useUnitName } from "@shared/lib/useUnitName";
import React, { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  CollapsibleFilters,
  EmptyState,
  Input,
  PageContainer,
  PageHeader,
  Pagination,
  Table,
  TableSkeleton,
  Tabs,
  Tag,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { useCurrentRole, useIsMobile, useStatusTabParam, type StatusTabDefinition } from "@shared/hooks";
import { useDebounce } from "@shared/hooks/useDebounce";
import {
  workflowStatusMeta,
  decisionMeta,
  formatDate,
} from "../components/replenishmentUtils";
import { useGetReplenishmentsQuery } from "@features/replenishments/api/replenishmentsApi";
import type {
  ReplenishmentListItem,
  ReplenishmentWorkflowStatus,
} from "@shared/types/replenishments/replenishment.types";

const REPLENISHMENT_STATUS_TABS: readonly StatusTabDefinition<ReplenishmentWorkflowStatus>[] = [
  { key: "all", label: "Tất cả" },
  { key: "submitted", label: "Chờ duyệt", status: "SUBMITTED", aliases: ["pending"] },
  { key: "approved", label: "Đã duyệt", status: "APPROVED" },
  { key: "closed", label: "Đã đóng", status: "CLOSED" },
  { key: "rejected", label: "Từ chối", status: "REJECTED" },
  { key: "cancelled", label: "Đã hủy", status: "CANCELLED" },
  { key: "draft", label: "Bản nháp", status: "DRAFT" },
];

export const ReplenishmentsListPage: React.FC = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const unitName = useUnitName();

  // Default tab based on role
  const isAccountant = role === "accountant";
  const defaultTab = isAccountant ? "approved" : "all";

  // Pagination & filter state
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const debouncedSearch = useDebounce(searchTerm.trim(), 300);
  const effectiveSearch = searchTerm.trim() ? debouncedSearch : "";
  const [createdFrom, setCreatedFrom] = useState<string>("");
  const [createdTo, setCreatedTo] = useState<string>("");

  const {
    activeKey: activeTab,
    statusParam,
    tabItems,
    handleTabChange,
  } = useStatusTabParam({
    tabs: REPLENISHMENT_STATUS_TABS,
    defaultKey: defaultTab,
    onChangeTab: () => setPage(1),
  });

  // Construct query arguments for backend
  const queryArgs = useMemo(() => {
    const params: {
      page: number;
      limit: number;
      search?: string;
      status?: ReplenishmentWorkflowStatus;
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
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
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
      render: (status: ReplenishmentWorkflowStatus, row) => {
        const meta = workflowStatusMeta[status] || {
          label: status,
          color: "default",
        };
        return (
          <>
            <Tag color={meta.color} className="text-(length:--font-size-sm) text-text-main!">{meta.label}</Tag>
            {row.needsRevision && (
              <Tag color={decisionMeta.REVISE.color} className="text-(length:--font-size-sm) text-text-main!">Cần sửa</Tag>
            )}
          </>
        );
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
            {record.linePreview?.slice(0, 2).map((line) => {
              // QĐ-02: "X <carton> + Y <base>" by catalogue names by the lot, else the carton snapshot, else the newest lot in use.
              const qty = formatCartons(
                line.qtyBase || undefined,
                line.lot?.piecesPerCarton ?? line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined,
                unitName(line.baseUom?.code),
                          cartonLabel(line, unitName) ?? "",
              );
              return (
              <div
                key={line.id}
                className="break-words"
                title={`${line.product.name || line.product.sku}: ${qty}`}
              >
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
                : {qty}
              </div>
              );
            })}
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

      {/* Top Row: Search/Filter date on left, Action buttons on right */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <CollapsibleFilters
          activeCount={[searchTerm, createdFrom, createdTo].filter(Boolean).length}
          className="grid grid-cols-1 gap-3 md:flex md:flex-wrap md:items-end md:gap-3 flex-1"
        >
          <div className="w-full md:w-64">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:flex md:items-center md:gap-2">
            <label className="w-full space-y-1 md:w-auto md:space-y-0 md:flex md:items-center md:gap-2">
              <span className="block text-(length:--font-size-sm) text-text-secondary md:whitespace-nowrap">Từ ngày:</span>
              <Input
                type="date"
                value={createdFrom}
                onChange={(e) => {
                  setCreatedFrom(e.target.value);
                  setPage(1);
                }}
                className="w-full md:w-36"
              />
            </label>
            <label className="w-full space-y-1 md:w-auto md:space-y-0 md:flex md:items-center md:gap-2">
              <span className="block text-(length:--font-size-sm) text-text-secondary md:whitespace-nowrap">Đến:</span>
              <Input
                type="date"
                value={createdTo}
                onChange={(e) => {
                  setCreatedTo(e.target.value);
                  setPage(1);
                }}
                className="w-full md:w-36"
              />
            </label>
          </div>

          {(searchTerm ||
            effectiveSearch ||
            createdFrom ||
            createdTo) && (
            <Button
              type="text"
              danger
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              size="small"
              className="w-full md:w-auto"
            >
              Xóa lọc
            </Button>
          )}
        </CollapsibleFilters>

        {/* Action Buttons on the right */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 max-[768px]:w-full">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
            loading={isFetching}
            className="flex-1 min-[769px]:flex-none"
          >
            Làm mới
          </Button>
          {(role === 'warehouse' || role === 'sales') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate("/replenishments/create")}
              className="w-full min-[769px]:w-auto"
            >
              Tạo mới
            </Button>
          )}
          <div className="flex-1 min-[769px]:flex-none [&_button]:w-full min-[769px]:[&_button]:w-auto">
            <ExcelExportButton url="/replenishments" title="Yeu cau bo sung" params={queryArgs} disabled={!!error || isFetching} />
          </div>
        </div>
      </div>

      {/* Main card with status tabs and table/cards */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-4 md:p-6 space-y-4">
        {/* Status navigation tabs */}
        <Tabs
          activeKey={activeTab}
          className="status-tabs-wrap [&_.ant-tabs-nav]:mb-0"
          onChange={handleTabChange}
          items={tabItems}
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

        {/* Data List / Table */}
        {isMobile ? (
          isLoading ? (
            <TableSkeleton
              rows={4}
              columns={3}
              ariaLabel="Đang tải danh sách đề nghị nhập hàng"
            />
          ) : items.length === 0 ? (
            <div className="py-6">
              <EmptyState
                description={
                  effectiveSearch ||
                  statusParam ||
                  createdFrom ||
                  createdTo
                    ? "Không tìm thấy kết quả phù hợp với điều kiện lọc hiện tại."
                    : "Chưa có đề nghị nhập hàng nào."
                }
              />
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((record) => {
                const meta = workflowStatusMeta[record.workflowStatus] || {
                  label: record.workflowStatus,
                  color: "default",
                };
                return (
                  <article
                    key={record.id}
                    className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/replenishments/${record.id}`}
                          className="font-bold text-(length:--font-size-md) text-brand hover:underline break-all"
                        >
                          {record.documentNo}
                        </Link>
                        <div className="text-(length:--font-size-xs) text-text-secondary mt-0.5 tabular-nums">
                          {formatDate(record.createdAt)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 shrink-0">
                        <Tag color={meta.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                          {meta.label}
                        </Tag>
                        {record.needsRevision && (
                          <Tag color={decisionMeta.REVISE.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                            Cần sửa
                          </Tag>
                        )}
                      </div>
                    </div>

                    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-(length:--font-size-sm)">
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Kho nhận</dt>
                        <dd className="m-0 font-medium text-text-main break-words">
                          {record.warehouse?.name || "Kho chưa đặt tên"}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Ngày cần hàng</dt>
                        <dd className="m-0 font-medium text-text-main tabular-nums">
                          {formatDate(record.neededOn)}
                        </dd>
                      </div>
                      <div className="min-w-0 col-span-2">
                        <dt className="text-text-secondary">Người lập</dt>
                        <dd className="m-0 text-text-main break-words">
                          {record.createdBy?.fullName || "Hệ thống"}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-md bg-bg-app border border-border-divider p-2.5 space-y-1 text-(length:--font-size-sm) tabular-nums">
                      <div className="font-semibold text-text-main">
                        {record.lineCount} dòng sản phẩm
                      </div>
                      {record.linePreview?.slice(0, 2).map((line) => {
                        const qty = formatCartons(
                          line.qtyBase || undefined,
                          line.lot?.piecesPerCarton ?? line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined,
                          unitName(line.baseUom?.code),
                          cartonLabel(line, unitName) ?? "",
                        );
                        return (
                          <div key={line.id} className="text-text-secondary break-words">
                            {line.product.sku && line.product.name ? (
                              <>
                                <span>{line.product.sku}</span>
                                {" - "}
                                <span className="font-medium text-text-main">{line.product.name}</span>
                              </>
                            ) : (
                              <span className="font-medium text-text-main">
                                {line.product.name || line.product.sku}
                              </span>
                            )}
                            : {qty}
                          </div>
                        );
                      })}
                      {record.lineCount > 2 && (
                        <div className="text-text-secondary">
                          và {record.lineCount - 2} sản phẩm khác...
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end border-t border-border-divider pt-2.5">
                      <Button
                        type="link"
                        size="small"
                        icon={<EyeOutlined />}
                        onClick={() => navigate(`/replenishments/${record.id}`)}
                      >
                        Xem chi tiết
                      </Button>
                    </div>
                  </article>
                );
              })}
              {total > limit && (
                <div className="flex justify-center pt-2">
                  <Pagination
                    current={page}
                    pageSize={limit}
                    total={total}
                    showSizeChanger={false}
                    onChange={(p, l) => {
                      setPage(p);
                      setLimit(l);
                    }}
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <Table<ReplenishmentListItem>
            columns={columns}
            dataSource={items}
            rowKey="id"
            loading={isFetching && items.length > 0}
            scroll={{ x: "max-content" }}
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
        )}
      </div>
    </PageContainer>
  );
};
