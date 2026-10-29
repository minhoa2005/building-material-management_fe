import React, { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Result, Tabs, message } from '@shared/ui';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import { receiptDraftStore } from '@features/receipts/receiptDraftStore';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import {
  CancelPurchaseOrderModal,
  CreateReceiptModal,
  EditPurchaseOrderModal,
  PurchaseOrderHeader,
  PurchaseOrderHistoryTab,
  PurchaseOrderItemsTable,
  PurchaseOrderReceiptsTab,
  PurchaseOrderSummaryCards,
  SendSupplierModal,
  SupplierConfirmationModal,
} from './components';

export const PurchaseOrderDetailPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const role = useCurrentRole();
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState<'items' | 'receipts' | 'history'>('items');

  // Modal open states
  const [receiptOpen, setReceiptOpen] = useState(() => searchParams.get('createReceipt') === 'true');
  const [editOpen, setEditOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const currentUser = getCurrentUser();
  const assignedWarehouse = useMemo(() => {
    return ownerStore.getWarehouses().find((w) => w.id === currentUser?.warehouseId);
  }, [currentUser?.warehouseId]);

  const data = useMemo(() => {
    void refreshKey;
    try {
      const order = purchaseOrderStore.getOrders().find((entry) => entry.id === id);
      const drafts = receiptDraftStore.getDrafts();
      return {
        order,
        source: order ? ownerStore.getReplenishmentById(order.sourceRequestId) : undefined,
        availableItems: order ? receiptDraftStore.getRemainingItems(order) : [],
        drafts: drafts.filter((draft) => draft.purchaseOrderId === id),
        error: '',
      };
    } catch {
      return {
        order: undefined,
        source: undefined,
        availableItems: [],
        drafts: [],
        error: 'Không thể tải đơn mua hàng và phiếu nhập nháp.',
      };
    }
  }, [id, refreshKey]);

  if (data.error) {
    return (
      <Result
        status="error"
        title={data.error}
        extra={<Button onClick={() => window.location.reload()}>Tải lại</Button>}
      />
    );
  }

  if (!data.order) {
    return (
      <Result
        status="404"
        title="Không tìm thấy đơn mua hàng"
        extra={<Button to="/purchase-orders">Về danh sách đơn mua hàng</Button>}
      />
    );
  }

  const order = data.order;

  // Warehouse permission check
  if (role === 'warehouse' && (!assignedWarehouse || assignedWarehouse.name !== data.source?.warehouseName)) {
    return (
      <Result
        status="403"
        title="Đơn mua hàng thuộc kho khác với kho được phân công"
        extra={<Button to="/purchase-orders">Về danh sách</Button>}
      />
    );
  }

  const available = data.availableItems.filter((item) => item.remainingBoxes > 0);
  const canCreateReceipt =
    role === 'warehouse' &&
    ['confirmed', 'partially_received'].includes(order.status) &&
    available.length > 0 &&
    Boolean(data.source?.warehouseName);

  // Actions
  const handleSendConfirm = (notes: string) => {
    purchaseOrderStore.sendToSupplier(order.id, notes);
    message.success('Đã gửi email đơn mua hàng cho nhà cung cấp qua máy chủ SMTP!');
    setRefreshKey((k) => k + 1);
  };

  const handleSupplierConfirm = (confirmData: {
    confirmedAt: string;
    confirmedDeliveryDate: string;
    confirmedQuantities: Record<string, number>;
    notes?: string;
    discrepancyReason?: string;
  }) => {
    purchaseOrderStore.recordSupplierConfirmation(order.id, confirmData);
    message.success('Đã ghi nhận phản hồi xác nhận từ nhà cung cấp thành công!');
    setRefreshKey((k) => k + 1);
  };

  const handleCancelConfirm = (reason: string) => {
    purchaseOrderStore.cancelOrder(order.id, reason);
    message.success('Đã huỷ đơn mua hàng!');
    setRefreshKey((k) => k + 1);
  };

  const handleEditSave = (updates: Partial<PurchaseOrder>) => {
    purchaseOrderStore.updateOrder(order.id, updates);
    message.success('Đã lưu các thay đổi cho đơn mua hàng nháp!');
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header with status and role action buttons */}
      <PurchaseOrderHeader
        order={order}
        role={role}
        sourceWarehouseName={data.source?.warehouseName}
        canCreateReceipt={canCreateReceipt}
        onOpenEdit={() => setEditOpen(true)}
        onOpenSend={() => setSendOpen(true)}
        onOpenConfirm={() => setConfirmOpen(true)}
        onOpenCancel={() => setCancelOpen(true)}
        onOpenCreateReceipt={() => setReceiptOpen(true)}
      />

      {/* Warehouse warning if source replenishment lacks warehouse name */}
      {role === 'warehouse' &&
        ['confirmed', 'partially_received'].includes(order.status) &&
        !data.source?.warehouseName && (
          <Alert
            type="error"
            message="Yêu cầu bổ sung nguồn chưa có kho nhận. Vui lòng kiểm tra trước khi lập phiếu nhập."
            showIcon
          />
        )}

      {/* UC-32 Summary KPI Cards Strip */}
      <PurchaseOrderSummaryCards order={order} />

      {/* Main Tabs Container */}
      <div className="space-y-4">
        <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
          <div className="px-4 pt-2 border-b border-border-divider bg-bg-neutral/10">
            <Tabs
              activeKey={activeTab}
              onChange={(k) => setActiveTab(k as typeof activeTab)}
              items={[
                {
                  key: 'items',
                  label: `Dòng Hàng (${order.items.length})`,
                },
                {
                  key: 'receipts',
                  label: `Phiếu Nhập Liên Quan (${data.drafts.length + (order.items.some((i) => (i.receivedBoxes || 0) > 0) ? 1 : 0)})`,
                },
                {
                  key: 'history',
                  label: `Lịch Sử (${order.history?.length || 0})`,
                },
              ]}
            />
          </div>

          <div className="p-4">
            {activeTab === 'items' && <PurchaseOrderItemsTable order={order} />}
            {activeTab === 'receipts' && (
              <PurchaseOrderReceiptsTab order={order} drafts={data.drafts} />
            )}
            {activeTab === 'history' && <PurchaseOrderHistoryTab order={order} />}
          </div>
        </Card>
      </div>

      {/* Modals & Dialogs */}
      {editOpen && (
        <EditPurchaseOrderModal
          open={editOpen}
          order={order}
          onClose={() => setEditOpen(false)}
          onSave={handleEditSave}
        />
      )}

      {sendOpen && (
        <SendSupplierModal
          open={sendOpen}
          order={order}
          onClose={() => setSendOpen(false)}
          onSendConfirm={handleSendConfirm}
        />
      )}

      {confirmOpen && (
        <SupplierConfirmationModal
          open={confirmOpen}
          order={order}
          onClose={() => setConfirmOpen(false)}
          onConfirm={handleSupplierConfirm}
        />
      )}

      {cancelOpen && (
        <CancelPurchaseOrderModal
          open={cancelOpen}
          order={order}
          onClose={() => setCancelOpen(false)}
          onCancelConfirm={handleCancelConfirm}
        />
      )}

      {canCreateReceipt && receiptOpen && (
        <CreateReceiptModal
          open={receiptOpen}
          order={order}
          warehouseName={data.source?.warehouseName ?? assignedWarehouse?.name ?? ''}
          availableItems={available}
          onClose={() => setReceiptOpen(false)}
        />
      )}
    </div>
  );
};

