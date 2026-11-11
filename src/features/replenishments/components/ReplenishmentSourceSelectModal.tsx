import React, { useState, useMemo, useEffect } from "react";
import {
  ApartmentOutlined,
  SearchOutlined,
  ReloadOutlined,
  ShoppingOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useCurrentRole } from "@shared/hooks";
import {
  Button,
  EmptyState,
  Input,
  Modal,
  Spin,
  Tabs,
  Tag,
} from "@shared/ui";
import {
  useGetReplenishmentSourceOptionsQuery,
  type ReplenishmentSourceDocument,
  type ReplenishmentSourceDocItem,
} from "../api/replenishmentsApi";
import type { ReplenishmentSourceInput } from "../replenishmentTypes";

export type SourceDocType = "stocktakes" | "saleorders";

export interface SourceSelectionResult {
  source: ReplenishmentSourceInput;
  docInfo: {
    documentNo: string;
    documentType: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
}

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

export const ReplenishmentSourceSelectModal: React.FC<
  ReplenishmentSourceSelectModalProps
> = ({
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
  const currentRole = useCurrentRole();
  const effectiveRole = role || currentRole;
  const isSales = effectiveRole === "sales";

  // Single tab determined by the user's role: sales -> saleorders, others (warehouse) -> stocktakes
  const activeTab: SourceDocType = isSales ? "saleorders" : "stocktakes";

  const [searchText, setSearchText] = useState("");

  // Sync state whenever modal opens
  useEffect(() => {
    if (open) {
      setSearchText("");
    }
  }, [open]);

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

  const rawDocs: ReplenishmentSourceDocument[] =
    responseData?.data?.items || [];

  // Filter documents client-side by documentNo or line item label
  const filteredDocs = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return rawDocs;
    return rawDocs.filter((doc) => {
      const matchDocNo = doc.documentNo?.toLowerCase().includes(keyword);
      const matchItems = doc.items?.some((item) =>
        item.label?.toLowerCase().includes(keyword),
      );
      return matchDocNo || matchItems;
    });
  }, [rawDocs, searchText]);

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
        <div className="p-3 bg-[#f8f9fc] rounded-lg border border-border-divider flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-text-main text-sm">
              {productName || "Sản phẩm"}
            </div>
            <div className="flex items-center gap-2 text-text-secondary">
              <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-border-divider font-semibold text-text-main">
                SKU: {productSku || "---"}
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
            <div className="text-right">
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
                      <span className="flex items-center gap-1.5 px-1 py-0.5 font-medium">
                        <ShoppingOutlined />
                        Đơn hàng bán
                      </span>
                    ),
                  },
                ]
              : [
                  {
                    key: "stocktakes",
                    label: (
                      <span className="flex items-center gap-1.5 px-1 py-0.5 font-medium">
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
                ? "Tìm theo mã đơn bán hàng, tên sản phẩm..."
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
        <div className="border border-border-divider rounded-lg overflow-hidden bg-white">
          <div className="max-h-[340px] overflow-y-auto">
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
                        ? "Không có đơn bán hàng đang mở cho sản phẩm này"
                        : "Không có phiếu kiểm kê hợp lệ cho sản phẩm này"
                  }
                />
              </div>
            ) : (
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-[#f8f9fc] sticky top-0 z-10 border-b border-border-divider text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 w-[200px]">
                      Mã chứng từ
                    </th>
                    <th scope="col" className="px-3 py-2.5 min-w-[260px]">
                      Dòng mặt hàng khớp trong chứng từ
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 w-[90px] text-center"
                    >
                      Phiên bản
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 w-[80px] text-center"
                    >
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {filteredDocs.map((doc) => {
                    const items = doc.items || [];
                    const isMultiLineSo =
                      doc.documentType === "sales_orders" && items.length > 1;

                    return (
                      <React.Fragment key={doc.id}>
                        <tr
                          onClick={() => {
                            if (!isMultiLineSo) {
                              handleSelectDoc(doc);
                            }
                          }}
                          className="cursor-pointer transition-colors hover:bg-[#f0f5ff] group"
                        >
                          <td className="px-3 py-3 align-top">
                            <div className="space-y-1">
                              <span className="font-mono font-semibold text-text-main text-sm group-hover:text-brand">
                                {doc.documentNo}
                                {doc.documentType === "stocktakes" &&
                                items[0]?.label
                                  ? ` · ${items[0].label}`
                                  : ""}
                              </span>
                              <div>
                                <Tag
                                  color={
                                    doc.documentType === "stocktakes"
                                      ? "blue"
                                      : "purple"
                                  }
                                  className="text-[11px] font-medium m-0 px-1.5 py-0"
                                >
                                  {doc.documentType === "stocktakes"
                                    ? "Kiểm kê"
                                    : "Đơn bán"}
                                </Tag>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 align-top">
                            {items.length === 0 ? (
                              <span className="text-xs text-text-tertiary italic">
                                Khớp theo bối cảnh kho / snapshot
                              </span>
                            ) : isMultiLineSo ? (
                              <div className="space-y-1.5">
                                <span className="text-xs text-text-secondary font-medium">
                                  Chọn dòng đơn hàng cần bổ sung:
                                </span>
                                <div className="space-y-1">
                                  {items.map((item) => (
                                    <button
                                      type="button"
                                      key={item.id}
                                      className="w-full flex items-center justify-between p-2 rounded border border-border-divider hover:border-brand hover:bg-brand/5 transition-colors text-left text-xs group/item"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectDoc(doc, item);
                                      }}
                                    >
                                      <span className="font-medium text-text-main group-hover/item:text-brand truncate">
                                        {item.label}
                                      </span>
                                      <span className="text-[11px] text-brand font-semibold whitespace-nowrap ml-2">
                                        Chọn dòng này →
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <div className="text-text-main font-medium text-xs">
                                  {items[0]?.label || productName}
                                </div>
                                <div className="text-[11px] text-text-tertiary">
                                  Mặt hàng khớp trực tiếp với yêu cầu
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center align-top">
                            <span className="text-xs text-text-secondary font-mono">
                              v{doc.version}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center align-middle">
                            {!isMultiLineSo && (
                              <Button
                                type="primary"
                                size="small"
                                className="text-xs font-medium"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectDoc(doc);
                                }}
                              >
                                Chọn
                              </Button>
                            )}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          {/* Summary footer */}
          <div className="px-4 py-2 bg-[#f8f9fc] border-t border-border-divider text-xs text-text-tertiary flex items-center justify-between">
            <span>Hiển thị {filteredDocs.length} chứng từ phù hợp</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ReplenishmentSourceSelectModal;
