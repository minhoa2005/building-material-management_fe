import { exactOrZero } from '@shared/lib/exactDecimal';
import { ExcelExportButton } from "@shared/components/ExcelExportButton";
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingOutlined,
  ReloadOutlined,
  ClearOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useHasPermission } from "@shared/hooks";
import { useDebounce } from "@shared/hooks/useDebounce";
import {
  Alert,
  Button,
  Card,
  Input,
  PageContainer,
  PageHeader,
  Select,
  Table,
  TableSkeleton,
  Tag,
  EmptyState,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { formatQuantity } from "@shared/lib/format";
import {
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderSupplierOptionsQuery,
} from "@features/purchase-orders/api/purchaseOrdersApi";
import type { PurchaseOrderListItem } from "@shared/types/purchase-orders/purchase-order.types";
import { CreatePurchaseOrderModal } from "../components/CreatePurchaseOrderModal";
import { orderUnitQuantity } from "../api/purchasePresentation";

export const PurchaseOrdersListPage: React.FC = () => {
  const navigate = useNavigate();
  const canRead = useHasPermission("purchase_order:read");
  const canCreate = useHasPermission("purchase_order:create");
  const canReadSuppliers = useHasPermission("supplier:read");
  const canReadRequests = useHasPermission("replenishment_request:read");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : "";
  const [supplierId, setSupplierId] = useState<string | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );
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
        status: statusFilter,
        outstanding: outstandingFilter,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      },
      { skip: !canRead },
    );

  const orders = data?.data?.items || [];
  const total = data?.data?.total || 0;

  const handleClearFilters = () => {
    setSearch("");
    setSupplierId(undefined);
    setStatusFilter(undefined);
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
          <div className="flex flex-col">
            <Button
              type="link"
              to={`/purchase-orders/${order.id}`}
              className="!p-0 !h-auto text-left text-(length:--font-size-md) font-bold text-brand hover:underline cursor-pointer"
            >
              {order.documentNo}
            </Button>
            <span className="text-(length:--font-size-xs) text-text-secondary mt-0.5 tabular-nums">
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
                const ordered = orderUnitQuantity(
                  line.enteredQty,
                  line.enteredUnit,
                  line.baseUom?.code,
                );
                return (
                  <div
                    key={line.lineId}
                    className="text-(length:--font-size-sm) text-text-secondary flex items-center justify-between gap-2"
                  >
                    <span className="truncate max-w-[220px]">
                      ,{" "}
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
                          {ordered && `Đặt ${ordered}, `}
                          Đã nhận {line.receivedQtyBase ?? "—"}/
                          {line.orderedQtyBase}{" "}
                          {line.baseUom?.name ?? line.baseUom?.code}
                          {line.outstandingQtyBase &&
                            exactOrZero(line.outstandingQtyBase).gt(0) && (
                              <span className="text-text-main font-semibold ml-1">
                                (Còn {formatQuantity(line.outstandingQtyBase, line.baseUom?.name ?? line.baseUom?.code)})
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
    [],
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
      <ExcelExportButton
        url="/purchase-orders"
        title="Don mua hang"
        params={{
          limit,
          search: effectiveSearch || undefined,
          supplierId,
          status: statusFilter,
          outstanding: outstandingFilter,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
        }}
        disabled={!!error || isFetching}
      />

      {error ? (
        <Alert
          type="error"
          message="Không thể tải danh sách đơn mua hàng"
          description="Vui lòng kiểm tra quyền truy cập kho hoặc làm mới lại trang."
          action={
            <Button icon={<ReloadOutlined />} onClick={() => refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {/* Filter & Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          />

          <div className="flex items-center gap-2">
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              variant="ghost"
            >
              Xóa lọc
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            icon={<ReloadOutlined />}
            onClick={() => refetch()}
            loading={isFetching}
          >
            Làm mới
          </Button>
          {canCreate && canReadSuppliers && canReadRequests ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateModalOpen(true)}
              className="font-bold shadow-xs"
            >
              Tạo đơn
            </Button>
          ) : null}
        </div>
      </div>

      {/* Main Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={orders}
          rowKey="id"
          loading={isFetching && orders.length > 0}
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
              <EmptyState description="Không có đơn mua hàng phù hợp" />
            ),
          }}
        />
      </Card>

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
