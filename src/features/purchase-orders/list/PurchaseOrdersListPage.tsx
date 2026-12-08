import { exactOrZero } from '@shared/lib/exactDecimal';
import { ExcelExportButton } from "@shared/components/ExcelExportButton";
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingOutlined,
  ReloadOutlined,
  ClearOutlined,
  PlusOutlined,
  DownOutlined,
} from "@ant-design/icons";
import { useHasPermission, useIsMobile, useStatusTabParam, type StatusTabDefinition } from "@shared/hooks";
import { useDebounce } from "@shared/hooks/useDebounce";
import {
  Alert,
  Button,
  CollapsibleFilters,
  Dropdown,
  Input,
  PageContainer,
  PageHeader,
  Pagination,
  Select,
  Table,
  TableSkeleton,
  Tabs,
  Tag,
  EmptyState,
  type MenuProps,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import {
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderSupplierOptionsQuery,
} from "@features/purchase-orders/api/purchaseOrdersApi";
import type { PurchaseOrderListItem } from "@shared/types/purchase-orders/purchase-order.types";
import { CreatePurchaseOrderModal } from "../components/CreatePurchaseOrderModal";
import { formatCartons } from "@shared/components/CartonQtyInput";
import { cartonLabel, useUnitName } from "@shared/lib/useUnitName";

const PURCHASE_ORDER_STATUS_TABS: readonly StatusTabDefinition[] = [
  { key: "all", label: "Tất cả" },
  { key: "open", label: "Chờ nhận", status: "OPEN" },
  { key: "partial", label: "Nhận một phần", status: "PARTIAL" },
  { key: "completed", label: "Đã nhận đủ", status: "COMPLETED" },
  { key: "closed", label: "Đã đóng", status: "CLOSED" },
  { key: "cancelled", label: "Đã hủy", status: "CANCELLED" },
  { key: "draft", label: "Bản nháp", status: "DRAFT" },
];

export const PurchaseOrdersListPage: React.FC = () => {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const navigate = useNavigate();
  const canRead = useHasPermission("purchase_order:read");
  const canCreate = useHasPermission("purchase_order:create");
  const canDirect = useHasPermission("purchase_order:direct");
  const canReadSuppliers = useHasPermission("supplier:read");
  const canReadRequests = useHasPermission("replenishment_request:read");
  const showCreateFromRr = canCreate && canReadSuppliers && canReadRequests;
  const showCreateDirect = canDirect && canReadSuppliers;
  const createMenuItems = useMemo<MenuProps["items"]>(() => {
    const items: NonNullable<MenuProps["items"]> = [];
    if (showCreateDirect) {
      items.push({
        key: "direct",
        label: "Tạo PO không tham chiếu",
        onClick: () => navigate("/purchase-orders/create"),
      });
    }
    if (showCreateFromRr) {
      items.push({
        key: "from-rr",
        label: "Tạo PO từ RR",
        onClick: () => setCreateModalOpen(true),
      });
    }
    return items;
  }, [showCreateDirect, showCreateFromRr, navigate]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : "";
  const [supplierId, setSupplierId] = useState<string | undefined>(undefined);
  const {
    activeKey: activeTab,
    statusParam,
    tabItems,
    handleTabChange,
  } = useStatusTabParam({
    tabs: PURCHASE_ORDER_STATUS_TABS,
    onChangeTab: () => setPage(1),
  });
  const [outstandingFilter, setOutstandingFilter] = useState<
    "YES" | "NO" | "UNKNOWN" | undefined
  >(undefined);
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");

  // Fetch Suppliers for filter
  const { data: suppliersRes, isFetching: isFetchingSuppliers } =
    useGetPurchaseOrderSupplierOptionsQuery(undefined, { skip: !canRead });
  const suppliers = suppliersRes?.data || [];

  // Fetch Purchase Orders
  const { data, isLoading, isFetching, error, refetch } =
    useGetPurchaseOrdersQuery(
      {
        page,
        limit,
        search: effectiveSearch || undefined,
        supplierId,
        status: statusParam,
        outstanding: outstandingFilter,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      },
      { skip: !canRead },
    );

  const orders = data?.data?.items || [];
  const total = data?.data?.total || 0;
  const hasActiveFilters = Boolean(
    effectiveSearch ||
      supplierId ||
      statusParam ||
      outstandingFilter ||
      createdFrom ||
      createdTo,
  );

  const handleClearFilters = () => {
    setSearch("");
    setSupplierId(undefined);
    setOutstandingFilter(undefined);
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
  };

  const columns: ColumnsType<PurchaseOrderListItem> = useMemo(
    () => [
      {
        title: "Số đơn mua",
        dataIndex: "documentNo",
        key: "documentNo",
        width: 170,
        render: (_, order) => (
          <div className="flex flex-col gap-1">
            <Button
              type="link"
              to={`/purchase-orders/${order.id}`}
              className="!p-0 !h-auto text-left text-(length:--font-size-md) font-bold text-brand hover:underline cursor-pointer"
            >
              {order.documentNo}
            </Button>
            {order.sourceMode === "DIRECT" && (
              <Tag className="w-fit m-0 text-(length:--font-size-sm) text-text-main!">
                Không tham chiếu
              </Tag>
            )}
            <span className="text-(length:--font-size-xs) text-text-secondary tabular-nums">
              Ngày lập:{" "}
              {order.createdAt
                ? new Date(order.createdAt).toLocaleDateString("vi-VN")
                : "—"}
            </span>
          </div>
        ),
      },
      {
        title: "Nhà cung cấp",
        key: "supplier",
        width: 220,
        render: (_, order) => (
          <div>
            <div className="font-semibold text-text-main text-(length:--font-size-md)">
              {order.supplier?.name || "Chưa xác định"}
            </div>
            <div className="text-(length:--font-size-sm) text-text-secondary">
              {order.supplier?.code || "—"}
            </div>
          </div>
        ),
      },
      {
        title: "Kho nhận",
        key: "warehouse",
        width: 170,
        render: (_, order) => (
          <div>
            <div className="text-(length:--font-size-md) font-medium text-text-main">
              {order.warehouse?.name || "Kho được giao"}
            </div>
            <div className="text-(length:--font-size-sm) text-text-secondary">
              {order.warehouse?.code || "—"}
            </div>
          </div>
        ),
      },
      {
        title: "Ngày dự kiến giao",
        dataIndex: "expectedOn",
        key: "deliveryDate",
        width: 140,
        render: (dateStr?: string) => (
          <span className="text-(length:--font-size-md) text-text-main font-medium tabular-nums">
            {dateStr ? new Date(dateStr).toLocaleDateString("vi-VN") : "—"}
          </span>
        ),
      },
      {
        title: "Dòng hàng & Tiến độ nhận",
        key: "linesPreview",
        render: (_, order) => {
          const preview = order.linePreview || [];
          return (
            <div className="space-y-1 py-1">
              <div className="text-(length:--font-size-md) font-semibold text-text-main tabular-nums">
                {order.lineCount} dòng mặt hàng
              </div>
              {preview.slice(0, 2).map((line) => {
                // QĐ-02: "X Hộp + Y Viên" (catalogue names) by the line's carton snapshot, else the newest lot in use.
                const perCarton = line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined;
                const unit = unitName(line.baseUom?.code);
                const qty = (value: string) => formatCartons(value, perCarton, unit, cartonLabel(line, unitName) ?? "");
                return (
                  <div
                    key={line.lineId}
                    className="text-(length:--font-size-sm) text-text-secondary flex items-center justify-between gap-2"
                  >
                    <span className="truncate max-w-[220px]">
                      {line.product.sku && line.product.name
                        ? `${line.product.sku} - ${line.product.name}`
                        : line.product.name || line.product.sku}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {line.quantityState === "INCOMPLETE" ? (
                        <Tag color="orange" className="text-(length:--font-size-sm) m-0 text-text-main!">
                          Chưa nhập đủ
                        </Tag>
                      ) : (
                        <span>
                          Đã nhận {line.receivedQtyBase ? qty(line.receivedQtyBase) : "—"} / {qty(line.orderedQtyBase)}
                          {line.outstandingQtyBase &&
                            exactOrZero(line.outstandingQtyBase).gt(0) && (
                              <span className="text-text-main font-semibold ml-1">
                                (Còn {qty(line.outstandingQtyBase)})
                              </span>
                            )}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
              {order.lineCount > 2 && (
                <div className="text-(length:--font-size-sm) text-text-secondary">
                  và {order.lineCount - 2} mặt hàng khác...
                </div>
              )}
            </div>
          );
        },
      },
      {
        title: "Trạng thái",
        dataIndex: "workflowStatus",
        key: "status",
        width: 140,
        render: (st: string) => {
          const map: Record<string, { label: string; color: string }> = {
            DRAFT: { label: "Bản nháp", color: "orange" },
            OPEN: { label: "Chờ nhận", color: "blue" },
            PARTIAL: { label: "Nhận một phần", color: "cyan" },
            COMPLETED: { label: "Đã nhận đủ", color: "green" },
            CLOSED: { label: "Đã đóng", color: "default" },
            CANCELLED: { label: "Đã hủy", color: "red" },
          };
          const info = map[st] ?? { label: st, color: "default" };
          return <Tag color={info.color} className="text-(length:--font-size-sm) text-text-main!">{info.label}</Tag>;
        },
      },
    ],
    [unitName],
  );

  if (!canRead)
    return (
      <Alert
        type="warning"
        showIcon
        message="Bạn không có quyền xem đơn mua hàng."
      />
    );

  return (
    <PageContainer>
      <PageHeader title="Đơn mua hàng" icon={<ShoppingOutlined />} />

      {/* Filter & Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <CollapsibleFilters
          activeCount={[search, supplierId, outstandingFilter].filter(Boolean).length}
          className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            placeholder="Tìm theo số đơn mua..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            allowClear
          />

          <Select
            allowClear
            placeholder="Lọc theo nhà cung cấp"
            loading={isFetchingSuppliers}
            value={supplierId}
            onChange={(value) => {
              setSupplierId(value);
              setPage(1);
            }}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            className="w-full"
          />

          <Select
            allowClear
            placeholder="Tiến độ nhận hàng"
            value={outstandingFilter}
            onChange={(value) => {
              setOutstandingFilter(value);
              setPage(1);
            }}
            options={[
              { value: "YES", label: "Chưa nhận đủ" },
              { value: "NO", label: "Đã nhận đủ" },
              { value: "UNKNOWN", label: "Chưa rõ" },
            ]}
            className="w-full"
          />

          <div className="flex items-center gap-2">
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              variant="ghost"
              className="w-full sm:w-auto"
            >
              Xóa lọc
            </Button>
          </div>
        </CollapsibleFilters>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-[768px]:w-full">
          <Button
            variant="outline"
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
            loading={isFetching}
            className="flex-1 min-[769px]:flex-none"
          >
            Làm mới
          </Button>
          {(createMenuItems?.length ?? 0) > 0 ? (
            <Dropdown
              trigger={["click"]}
              placement="bottomRight"
              menu={{ items: createMenuItems }}
            >
              <Button
                type="primary"
                icon={<PlusOutlined />}
                rightIcon={<DownOutlined />}
                className="w-full min-[769px]:w-auto font-bold shadow-xs"
              >
                Tạo đơn mới
              </Button>
            </Dropdown>
          ) : null}
          <div className="flex-1 min-[769px]:flex-none [&_button]:w-full min-[769px]:[&_button]:w-auto">
            <ExcelExportButton
              url="/purchase-orders"
              title="Don mua hang"
              params={{
                limit,
                search: effectiveSearch || undefined,
                supplierId,
                status: statusParam,
                outstanding: outstandingFilter,
                createdFrom: createdFrom || undefined,
                createdTo: createdTo || undefined,
              }}
              disabled={!!error || isFetching}
            />
          </div>
        </div>
      </div>

      {/* Main card with status tabs and table/cards */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-4 md:p-6 space-y-4">
        <Tabs
          activeKey={activeTab}
          className="status-tabs-wrap [&_.ant-tabs-nav]:mb-0"
          onChange={handleTabChange}
          items={tabItems}
        />

        {error ? (
          <Alert
            type="error"
            showIcon
            message="Không thể tải danh sách đơn mua hàng"
            description="Vui lòng kiểm tra quyền truy cập kho hoặc làm mới lại trang."
            action={
              <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
                Thử lại
              </Button>
            }
          />
        ) : null}

        {isMobile ? (
          isLoading ? (
            <TableSkeleton
              rows={4}
              columns={3}
              ariaLabel="Đang tải danh sách đơn mua hàng"
            />
          ) : orders.length === 0 ? (
            <div className="py-6">
              <EmptyState
                description={
                  hasActiveFilters
                    ? "Không có đơn mua hàng phù hợp với điều kiện lọc hiện tại."
                    : "Chưa có đơn mua hàng nào."
                }
              />
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const statusMap: Record<string, { label: string; color: string }> = {
                  DRAFT: { label: "Bản nháp", color: "orange" },
                  OPEN: { label: "Chờ nhận", color: "blue" },
                  PARTIAL: { label: "Nhận một phần", color: "cyan" },
                  COMPLETED: { label: "Đã nhận đủ", color: "green" },
                  CLOSED: { label: "Đã đóng", color: "default" },
                  CANCELLED: { label: "Đã hủy", color: "red" },
                };
                const statusInfo = statusMap[order.workflowStatus] ?? {
                  label: order.workflowStatus,
                  color: "default",
                };
                const preview = order.linePreview || [];
                return (
                  <article
                    key={order.id}
                    className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <Button
                          type="link"
                          to={`/purchase-orders/${order.id}`}
                          className="!p-0 !h-auto text-left text-(length:--font-size-md) font-bold text-brand hover:underline cursor-pointer break-all"
                        >
                          {order.documentNo}
                        </Button>
                        {order.sourceMode === "DIRECT" && (
                          <div>
                            <Tag className="m-0 text-(length:--font-size-sm) text-text-main!">
                              Không tham chiếu
                            </Tag>
                          </div>
                        )}
                        <div className="text-(length:--font-size-xs) text-text-secondary tabular-nums">
                          Ngày lập:{" "}
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString("vi-VN")
                            : "—"}
                        </div>
                      </div>
                      <Tag
                        color={statusInfo.color}
                        className="m-0 shrink-0 text-(length:--font-size-sm) text-text-main!"
                      >
                        {statusInfo.label}
                      </Tag>
                    </div>

                    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-(length:--font-size-sm)">
                      <div className="min-w-0 col-span-2">
                        <dt className="text-text-secondary">Nhà cung cấp</dt>
                        <dd className="m-0 font-semibold text-text-main break-words">
                          {order.supplier?.name || "Chưa xác định"}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Kho nhận</dt>
                        <dd className="m-0 font-medium text-text-main break-words">
                          {order.warehouse?.name || "Kho được giao"}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Dự kiến giao</dt>
                        <dd className="m-0 font-medium text-text-main tabular-nums">
                          {order.expectedOn
                            ? new Date(order.expectedOn).toLocaleDateString("vi-VN")
                            : "—"}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-md bg-bg-app border border-border-divider p-2.5 space-y-1.5 text-(length:--font-size-sm)">
                      <div className="font-semibold text-text-main tabular-nums">
                        {order.lineCount} dòng mặt hàng
                      </div>
                      {preview.slice(0, 2).map((line) => {
                        const perCarton =
                          line.packagingSnapshot?.baseUnitsPerPackage ??
                          line.fallbackPiecesPerCarton ??
                          undefined;
                        const unit = unitName(line.baseUom?.code);
                        const qty = (value: string) =>
                          formatCartons(value, perCarton, unit, cartonLabel(line, unitName) ?? "");
                        return (
                          <div key={line.lineId} className="space-y-0.5 text-text-secondary">
                            <div className="font-medium text-text-main break-words">
                              {line.product.sku && line.product.name
                                ? `${line.product.sku} - ${line.product.name}`
                                : line.product.name || line.product.sku}
                            </div>
                            <div className="tabular-nums">
                              {line.quantityState === "INCOMPLETE" ? (
                                <Tag
                                  color="orange"
                                  className="text-(length:--font-size-sm) m-0 text-text-main!"
                                >
                                  Chưa nhập đủ
                                </Tag>
                              ) : (
                                <>
                                  Đã nhận {line.receivedQtyBase ? qty(line.receivedQtyBase) : "—"} / {qty(line.orderedQtyBase)}
                                  {line.outstandingQtyBase &&
                                    exactOrZero(line.outstandingQtyBase).gt(0) && (
                                      <span className="text-text-main font-semibold ml-1">
                                        (Còn {qty(line.outstandingQtyBase)})
                                      </span>
                                    )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {order.lineCount > 2 && (
                        <div className="text-text-secondary">
                          và {order.lineCount - 2} mặt hàng khác...
                        </div>
                      )}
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
          <Table
            columns={columns}
            dataSource={orders}
            rowKey="id"
            loading={isFetching && orders.length > 0}
            scroll={{ x: "max-content" }}
            pagination={{
              current: page,
              pageSize: limit,
              total,
              onChange: (p, l) => {
                setPage(p);
                setLimit(l);
              },
              showTotal: (tot) => `Tổng cộng ${tot} đơn mua hàng`,
            }}
            locale={{
              emptyText: isLoading ? (
                <TableSkeleton
                  rows={5}
                  columns={6}
                  ariaLabel="Đang tải danh sách đơn mua hàng"
                />
              ) : (
                <div className="py-6">
                  <EmptyState
                    description={
                      hasActiveFilters
                        ? "Không có đơn mua hàng phù hợp với điều kiện lọc hiện tại."
                        : "Chưa có đơn mua hàng nào."
                    }
                  />
                </div>
              ),
            }}
          />
        )}
      </div>

      {canCreate && canReadSuppliers && canReadRequests && createModalOpen && (
        <CreatePurchaseOrderModal
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onSuccess={(newPoId) => {
            setCreateModalOpen(false);
            refetch();
            navigate(`/purchase-orders/${newPoId}`);
          }}
        />
      )}
    </PageContainer>
  );
};

export default PurchaseOrdersListPage;
