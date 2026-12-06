import React, { useState, useMemo } from "react";
import {
  ApartmentOutlined,
  CheckOutlined,
  SearchOutlined,
  ReloadOutlined,
  ShoppingOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useCurrentRole, useIsMobile } from "@shared/hooks";
import {
  Button,
  EmptyState,
  Input,
  Modal,
  Spin,
  Table,
  Tabs,
  Tag,
} from "@shared/ui";
import {
  useGetReplenishmentSourceOptionsQuery,
} from "../api/replenishmentsApi";
import type {
  ReplenishmentSourceDocument,
  ReplenishmentSourceDocItem,
  ReplenishmentSourceInput,
  SourceSelectionResult,
} from "@shared/types/replenishments/replenishment.types";

export type SourceDocType = "stocktakes" | "saleorders";

export interface ReplenishmentSourceSelectModalProps {
  open: boolean;
  onClose: () => void;
  productId: string;
  productName: string;
  productSku?: string;
  warehouseId?: string;
  warehouseName?: string;
  requestId?: string;
  currentSource?: ReplenishmentSourceInput;
  currentSourceDocInfo?: {
    documentNo?: string;
    documentType?: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
  onSelectSource: (selection: SourceSelectionResult | null) => void;
  role?: string;
}

export const ReplenishmentSourceSelectModal: React.FC<ReplenishmentSourceSelectModalProps> = (props) =>
  props.open ? <SourceSelectSession key={`${props.productId}:${props.warehouseId ?? ""}`} {...props} /> : null;

const SourceSelectSession: React.FC<ReplenishmentSourceSelectModalProps> = ({
  open,
  onClose,
  productId,
  productName,
  productSku,
  warehouseId,
  warehouseName,
  requestId,
  currentSourceDocInfo,
  onSelectSource,
  role,
}) => {
  const isMobile = useIsMobile();
  const currentRole = useCurrentRole();
  const effectiveRole = role || currentRole;
  const isSales = effectiveRole === "sales";

  // Single tab determined by the user's role: sales -> saleorders, others (warehouse) -> stocktakes
  const activeTab: SourceDocType = isSales ? "saleorders" : "stocktakes";

  const [searchText, setSearchText] = useState("");

  // Query options based on role's source type
  const {
    data: responseData,
    isLoading,
    isFetching,
    refetch,
  } = useGetReplenishmentSourceOptionsQuery(
    {
      type: activeTab,
      productId: productId || undefined,
      warehouseId:
        activeTab === "stocktakes" ? warehouseId || undefined : undefined,
      requestId: requestId || undefined,
      page: 1,
      limit: 100,
    },
    {
      skip: !open || !productId,
    },
  );

  // Filter documents client-side by documentNo or line item label.
  const filteredDocs = useMemo(() => {
    const rawDocs = responseData?.data?.items || [];
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return rawDocs;
    return rawDocs.filter((doc) => {
      const matchDocNo = doc.documentNo?.toLowerCase().includes(keyword);
      const matchItems = doc.items?.some((item) =>
        item.label?.toLowerCase().includes(keyword),
      );
      return matchDocNo || matchItems;
    });
  }, [responseData, searchText]);

  const handleSelectDoc = (
    doc: ReplenishmentSourceDocument,
    item?: ReplenishmentSourceDocItem,
  ) => {
    if (doc.documentType === "sales_orders") {
      const selectedItem = item || doc.items?.[0];
      const source: ReplenishmentSourceInput = {
        triggerType: "SALES_SHORTAGE",
        documentType: "sales_orders",
        documentId: doc.id,
        itemId: selectedItem?.id || undefined,
        version: doc.version,
      };
      onSelectSource({
        source,
        docInfo: {
          documentNo: doc.documentNo,
          documentType: "sales_orders",
          itemLabel: selectedItem?.label,
        },
      });
    } else {
      const selectedItem = doc.items?.[0];
      const source: ReplenishmentSourceInput = {
        triggerType: "STOCKTAKE_LOW_STOCK",
        documentType: "stocktakes",
        documentId: doc.id,
        version: doc.version,
      };
      onSelectSource({
        source,
        docInfo: {
          documentNo: doc.documentNo,
          documentType: "stocktakes",
          itemLabel: selectedItem?.label,
        },
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={780}
      destroyOnHidden
      footer={null}
      title={
        <div className="flex items-center gap-2 pb-2 border-b border-border-divider">
          <ApartmentOutlined className="text-brand text-lg" />
          <span className="text-base font-bold text-text-main">
            Chọn chứng từ nguồn nhu cầu
          </span>
        </div>
      }
    >
      <div className="space-y-4 pt-2">
        {/* Product Context Banner */}
        <div className="p-3 bg-bg-app rounded-md border border-border-divider flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold text-text-main text-sm break-words">
              {productName || "Sản phẩm"}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-text-secondary">
              <span className="font-mono bg-white px-2 py-0.5 rounded-sm border border-border-divider font-semibold text-text-main">
                Mã hàng: {productSku || "---"}
              </span>
              {warehouseName && (
                <span>
                  Kho nhận:{" "}
                  <strong className="text-text-main">{warehouseName}</strong>
                </span>
              )}
            </div>
          </div>
          {currentSourceDocInfo?.documentNo && (
            <div className="sm:text-right">
              <span className="text-text-tertiary">Đang liên kết: </span>
              <Tag
                color={
                  currentSourceDocInfo.documentType === "stocktakes"
                    ? "blue"
                    : "purple"
                }
                className="m-0 font-mono text-xs"
              >
                {currentSourceDocInfo.documentNo}
              </Tag>
            </div>
          )}
        </div>

        {/* Single Tab Display depending on user's role */}
        <Tabs
          activeKey={activeTab}
          items={
            isSales
              ? [
                  {
                    key: "saleorders",
                    label: (
                      <span className="flex items-center gap-2 px-1 py-0.5 font-medium">
                        <ShoppingOutlined />
                        Yêu cầu mua hàng của khách
                      </span>
                    ),
                  },
                ]
              : [
                  {
                    key: "stocktakes",
                    label: (
                      <span className="flex items-center gap-2 px-1 py-0.5 font-medium">
                        <InboxOutlined />
                        Phiếu kiểm kê kho
                      </span>
                    ),
                  },
                ]
          }
        />

        {/* Search bar and refresh button */}
        <div className="flex items-center gap-2">
          <Input
            prefix={<SearchOutlined className="text-text-tertiary" />}
            placeholder={
              isSales
                ? "Tìm theo mã yêu cầu mua hàng của khách, tên sản phẩm..."
                : "Tìm theo mã phiếu kiểm kê, tên sản phẩm..."
            }
            allowClear
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="flex-1"
          />
          <Button
            icon={<ReloadOutlined spin={isFetching} />}
            onClick={() => refetch()}
            title="Tải lại danh sách"
          ></Button>
        </div>

        {/* Document List Table */}
        <div className="border border-border-divider rounded-md overflow-hidden bg-white">
          {isLoading ? (
            <div className="p-12 text-center">
              <Spin tip="Đang tải danh sách chứng từ..." />
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="p-8">
              <EmptyState
                description={
                  searchText
                    ? "Không tìm thấy chứng từ khớp với từ khóa tìm kiếm"
                    : isSales
                      ? "Không có yêu cầu mua hàng của khách đang mở cho sản phẩm này"
                      : "Không có phiếu kiểm kê hợp lệ cho sản phẩm này"
                }
              />
            </div>
          ) : isMobile ? (
            <div className="max-h-[55vh] overflow-y-auto divide-y divide-border-divider">
              {filteredDocs.map((doc) => {
                const items = doc.items || [];
                const isMultiLineSo =
                  doc.documentType === "sales_orders" && items.length > 1;
                return (
                  <div key={doc.id} className="p-3 space-y-2.5 bg-bg-card">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-text-main text-(length:--font-size-md) break-words">
                          {doc.documentNo}
                          {doc.documentType === "stocktakes" && items[0]?.label
                            ? `, ${items[0].label}`
                            : ""}
                        </div>
                        <Tag
                          color={
                            doc.documentType === "stocktakes" ? "blue" : "purple"
                          }
                          className="text-(length:--font-size-sm) font-medium m-0 px-2 py-0 text-text-main!"
                        >
                          {doc.documentType === "stocktakes" ? "Kiểm kê" : "Yêu cầu khách"}
                        </Tag>
                      </div>
                      {!isMultiLineSo && (
                        <Button
                          type="primary"
                          size="middle"
                          leftIcon={<CheckOutlined />}
                          className="shrink-0 text-(length:--font-size-sm) font-medium"
                          onClick={() => handleSelectDoc(doc)}
                        >
                          Chọn
                        </Button>
                      )}
                    </div>

                    {items.length === 0 ? (
                      <div className="text-(length:--font-size-sm) text-text-secondary italic">
                        Khớp theo bối cảnh kho / snapshot
                      </div>
                    ) : isMultiLineSo ? (
                      <div className="space-y-2">
                        <div className="text-(length:--font-size-sm) text-text-secondary font-medium">
                          Chọn dòng đơn hàng cần bổ sung:
                        </div>
                        <div className="space-y-1.5">
                          {items.map((item) => (
                            <Button
                              type="default"
                              size="middle"
                              key={item.id}
                              className="w-full flex items-center justify-between gap-2 p-2.5 h-auto text-left text-(length:--font-size-sm)"
                              onClick={() => handleSelectDoc(doc, item)}
                            >
                              <span className="font-medium text-text-main break-words whitespace-normal">
                                {item.label}
                              </span>
                              <span className="text-(length:--font-size-sm) text-brand font-semibold whitespace-nowrap shrink-0">
                                Chọn dòng
                              </span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5 text-(length:--font-size-sm)">
                        <div className="text-text-main font-medium break-words">
                          {items[0]?.label || productName}
                        </div>
                        <div className="text-text-secondary">
                          Mặt hàng khớp trực tiếp với yêu cầu
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <Table<ReplenishmentSourceDocument>
              dataSource={filteredDocs}
              rowKey="id"
              pagination={false}
              scroll={{ x: "max-content", y: 340 }}
              onRow={(doc) => ({
                onClick: () => {
                  const isMultiLineSo =
                    doc.documentType === "sales_orders" && (doc.items?.length || 0) > 1;
                  if (!isMultiLineSo) {
                    handleSelectDoc(doc);
                  }
                },
                className: "cursor-pointer hover:bg-bg-row-active",
              })}
              columns={[
                {
                  title: "Mã chứng từ",
                  key: "documentNo",
                  width: 200,
                  render: (_, doc) => {
                    const items = doc.items || [];
                    return (
                      <div className="space-y-1">
                        <span className="font-semibold text-text-main text-(length:--font-size-md)">
                          {doc.documentNo}
                          {doc.documentType === "stocktakes" && items[0]?.label
                            ? `, ${items[0].label}`
                            : ""}
                        </span>
                        <div>
                          <Tag
                            color={
                              doc.documentType === "stocktakes" ? "blue" : "purple"
                            }
                            className="text-(length:--font-size-sm) font-medium m-0 px-2 py-0 text-text-main!"
                          >
                            {doc.documentType === "stocktakes" ? "Kiểm kê" : "Yêu cầu khách"}
                          </Tag>
                        </div>
                      </div>
                    );
                  },
                },
                {
                  title: "Dòng mặt hàng khớp trong chứng từ",
                  key: "items",
                  render: (_, doc) => {
                    const items = doc.items || [];
                    const isMultiLineSo =
                      doc.documentType === "sales_orders" && items.length > 1;

                    if (items.length === 0) {
                      return (
                        <span className="text-(length:--font-size-sm) text-text-secondary italic">
                          Khớp theo bối cảnh kho / snapshot
                        </span>
                      );
                    }

                    if (isMultiLineSo) {
                      return (
                        <div className="space-y-2">
                          <span className="text-(length:--font-size-sm) text-text-secondary font-medium">
                            Chọn dòng đơn hàng cần bổ sung:
                          </span>
                          <div className="space-y-1">
                            {items.map((item) => (
                              <Button
                                type="default"
                                size="small"
                                key={item.id}
                                className="w-full flex items-center justify-between p-2 h-auto text-left text-(length:--font-size-sm)"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectDoc(doc, item);
                                }}
                              >
                                <span className="font-medium text-text-main truncate">
                                  {item.label}
                                </span>
                                <span className="text-(length:--font-size-sm) text-brand font-semibold whitespace-nowrap ml-2">
                                  Chọn dòng này
                                </span>
                              </Button>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-0.5">
                        <div className="text-text-main font-medium text-(length:--font-size-sm)">
                          {items[0]?.label || productName}
                        </div>
                        <div className="text-(length:--font-size-sm) text-text-secondary">
                          Mặt hàng khớp trực tiếp với yêu cầu
                        </div>
                      </div>
                    );
                  },
                },
                {
                  title: "Thao tác",
                  key: "action",
                  width: 90,
                  align: "center",
                  render: (_, doc) => {
                    const isMultiLineSo =
                      doc.documentType === "sales_orders" && (doc.items?.length || 0) > 1;
                    if (isMultiLineSo) return null;
                    return (
                      <Button
                        type="primary"
                        size="small"
                        leftIcon={<CheckOutlined />}
                        className="text-(length:--font-size-sm) font-medium"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectDoc(doc);
                        }}
                      >
                        Chọn
                      </Button>
                    );
                  },
                },
              ]}
            />
          )}
          {/* Summary footer */}
          <div className="px-4 py-2 bg-bg-app border-t border-border-divider text-xs text-text-tertiary flex items-center justify-between">
            <span>Hiển thị {filteredDocs.length} chứng từ phù hợp</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ReplenishmentSourceSelectModal;
