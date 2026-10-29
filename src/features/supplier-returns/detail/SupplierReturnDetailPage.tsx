import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Result, message } from '@shared/ui';
import { RollbackOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@shared/lib';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';
import type { WarehouseLocation } from '@features/warehouses/types';
import {
  SupplierReturnDetailHeader,
  SupplierReturnGeneralCard,
  SupplierReturnLinesTable,
  SupplierReturnApprovalCard,
  SupplierReturnShipmentCard,
  SupplierReturnApproveModal,
  SupplierReturnRejectModal,
  SupplierReturnShipmentModal,
} from './components';

export const SupplierReturnDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useCurrentRole();

  // Load supplier return order
  const [order, setOrder] = useState<SupplierReturnOrder | undefined>(() => {
    return id ? ownerStore.getSupplierReturnById(id) : undefined;
  });

  const locations: WarehouseLocation[] = useMemo(() => ownerStore.getLocations(), []);

  // Modals state
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [shipmentModalOpen, setShipmentModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reload function
  const reloadOrder = () => {
    if (id) {
      setOrder(ownerStore.getSupplierReturnById(id));
    }
  };

  // 404 state
  if (!order) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Result
          status="404"
          title="Không tìm thấy yêu cầu trả hàng"
          subTitle={`Không tồn tại yêu cầu trả hàng với mã "${id}".`}
          extra={
            <Button
              variant="primary"
              onClick={() => navigate('/supplier-returns')}
              leftIcon={<RollbackOutlined />}
            >
              Về danh sách trả hàng NCC
            </Button>
          }
        />
      </div>
    );
  }

  // Handle Edit for Accountant (when in draft)
  const handleEdit = () => {
    navigate(
      `/supplier-returns/create?prefillId=${order.id}&supplierId=${order.supplierId || ''}&reason=${encodeURIComponent(order.returnReason || '')}`,
    );
  };

  // Handle Submit Draft for Accountant
  const handleSubmitDraft = () => {
    setIsSubmitting(true);
    try {
      ownerStore.submitSupplierReturn(order.id);
      message.success('Đã gửi duyệt yêu cầu trả hàng NCC (Chờ duyệt)!');
      reloadOrder();
    } catch {
      message.error('Có lỗi xảy ra khi gửi duyệt.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Approve for Owner (UC-100)
  const handleConfirmApprove = (data: {
    compensationType: 'refund' | 'exchange' | 'debt_deduction';
    notes: string;
    penaltyApplied: boolean;
    approvedQtys: Record<string, number>;
  }) => {
    setIsSubmitting(true);
    try {
      ownerStore.approveSupplierReturn(
        order.id,
        data.compensationType,
        data.notes,
        data.penaltyApplied,
        data.approvedQtys,
      );
      setApproveModalOpen(false);
      message.success('Phê duyệt yêu cầu trả hàng NCC thành công (UC-100)!');
      reloadOrder();
    } catch {
      message.error('Có lỗi xảy ra khi phê duyệt.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Reject for Owner (UC-100)
  const handleConfirmReject = (reason: string) => {
    setIsSubmitting(true);
    try {
      ownerStore.rejectSupplierReturn(order.id, reason);
      setRejectModalOpen(false);
      message.success('Đã từ chối yêu cầu trả hàng NCC.');
      reloadOrder();
    } catch {
      message.error('Có lỗi xảy ra khi từ chối.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Shipment for Warehouse (M-N28)
  const handleConfirmShipment = (data: {
    shippedBy: string;
    shipmentDocCode?: string;
    shipmentNotes: string;
    shippedQtys: Record<string, number>;
    shipLocations: Record<string, string>;
  }) => {
    setIsSubmitting(true);
    try {
      ownerStore.shipSupplierReturn(order.id, data);
      setShipmentModalOpen(false);
      message.success('Đã hoàn tất xuất hàng trả NCC & cập nhật trừ tồn kho (M-N28)!');
      reloadOrder();
    } catch {
      message.error('Có lỗi xảy ra khi xuất hàng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Print
  const handlePrint = () => {
    message.info(`Đang kết xuất và in phiếu trả hàng ${order.code}...`);
    window.print();
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Detail Header with Role Actions */}
      <SupplierReturnDetailHeader
        order={order}
        role={role}
        onBack={() => navigate('/supplier-returns')}
        onEdit={handleEdit}
        onSubmitDraft={handleSubmitDraft}
        onOpenApprove={() => setApproveModalOpen(true)}
        onOpenReject={() => setRejectModalOpen(true)}
        onOpenShipment={() => setShipmentModalOpen(true)}
        onPrint={handlePrint}
      />

      {/* 2. General Information Cards */}
      <SupplierReturnGeneralCard order={order} />

      {/* 3. Return Items Lines Table */}
      <SupplierReturnLinesTable order={order} />

      {/* 4. Approval Result Block */}
      <SupplierReturnApprovalCard order={order} />

      {/* 5. Warehouse Shipment Block (M-N28) */}
      <SupplierReturnShipmentCard order={order} />

      {/* UC-100 Approve Modal for Store Owner */}
      {approveModalOpen && (
        <SupplierReturnApproveModal
          open={approveModalOpen}
          onClose={() => setApproveModalOpen(false)}
          onConfirm={handleConfirmApprove}
          order={order}
          isSubmitting={isSubmitting}
        />
      )}

      {/* Reject Modal for Store Owner */}
      {rejectModalOpen && (
        <SupplierReturnRejectModal
          open={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          onConfirm={handleConfirmReject}
          order={order}
          isSubmitting={isSubmitting}
        />
      )}

      {/* Warehouse Shipment Modal */}
      {shipmentModalOpen && (
        <SupplierReturnShipmentModal
          open={shipmentModalOpen}
          onClose={() => setShipmentModalOpen(false)}
          onConfirm={handleConfirmShipment}
          order={order}
          locations={locations}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
};


