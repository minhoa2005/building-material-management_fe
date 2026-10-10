import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileTextOutlined,
  HistoryOutlined,
  RollbackOutlined,
  ShopOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import { Button, Card, Result, Tabs, message } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import type { SupplierPartner } from '@features/owner/ownerTypes';
import {
  SupplierDeactivateModal,
  SupplierDetailHeader,
  SupplierInfoTab,
  SupplierOrdersTab,
  SupplierReceiptsTab,
  SupplierReturnsTab,
} from './components';

export const SupplierDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isAccountant = role === 'accountant';

  const [activeTab, setActiveTab] = useState<string>('info');
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  // Load supplier data
  const supplier = useMemo(() => {
    if (!id) return undefined;
    return ownerStore.getSupplierById(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, refreshKey]);

  // Query blocking orders for UC-22 rule: orders with status 'sent' or 'confirmed'
  const blockingOrders = useMemo(() => {
    if (!id) return [];
    return purchaseOrderStore
      .getOrders()
      .filter(
        (order) =>
          order.supplierId === id &&
          (order.status === 'sent' || order.status === 'confirmed'),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, refreshKey]);

  // Counts for tabs badges
  const poCount = useMemo(() => {
    if (!id) return 0;
    return purchaseOrderStore.getOrders().filter((o) => o.supplierId === id).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, refreshKey]);

  const returnCount = useMemo(() => {
    if (!supplier) return 0;
    return ownerStore
      .getSupplierReturns()
      .filter(
        (r) =>
          (r.supplierCode && r.supplierCode.toUpperCase() === supplier.code.toUpperCase()) ||
          (r.supplierName && r.supplierName.toLowerCase() === supplier.name.toLowerCase()),
      ).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplier, refreshKey]);

  // Not found state
  if (!supplier) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Result
          status="404"
          title="Không tìm thấy nhà cung cấp"
          subTitle={`Hồ sơ nhà cung cấp với mã định danh "${id}" không tồn tại hoặc đã bị xoá.`}
          extra={
            <Button
              variant="primary"
              leftIcon={<ShopOutlined />}
              onClick={() => navigate('/suppliers')}
            >
              Về danh sách nhà cung cấp
            </Button>
          }
        />
      </div>
    );
  }

  // Handle Save edits (UC-21)
  const handleSaveSupplier = async (
    data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>,
  ) => {
    try {
      setIsSubmitting(true);
      ownerStore.updateSupplier(supplier.id, data);
      message.success(`Cập nhật thông tin nhà cung cấp "${data.name}" thành công!`);
      setIsEditing(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra khi cập nhật';
      message.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle UC-22 Deactivation
  const handleConfirmDeactivate = (reason: string) => {
    try {
      ownerStore.toggleSupplierStatus(supplier.id, reason);
      message.success(`Đã tạm dừng hợp tác với nhà cung cấp "${supplier.name}"!`);
      setIsDeactivateModalOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra';
      message.error(errorMsg);
    }
  };

  // Handle UC-22 Reactivation
  const handleConfirmReactivate = () => {
    try {
      ownerStore.toggleSupplierStatus(supplier.id);
      message.success(`Đã kích hoạt lại quan hệ hợp tác với nhà cung cấp "${supplier.name}"!`);
      setIsDeactivateModalOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra';
      message.error(errorMsg);
    }
  };

  const tabItems = [
    {
      key: 'info',
      label: (
        <span className="flex items-center gap-1.5">
          <FileTextOutlined /> Thông Tin Chi Tiết
        </span>
      ),
      children: (
        <SupplierInfoTab
          supplier={supplier}
          isEditing={isEditing}
          onSave={handleSaveSupplier}
          onCancelEdit={() => setIsEditing(false)}
          isSubmitting={isSubmitting}
        />
      ),
    },
    {
      key: 'orders',
      label: (
        <span className="flex items-center gap-1.5">
          <ShoppingOutlined /> Đơn Mua Hàng ({poCount})
        </span>
      ),
      children: <SupplierOrdersTab supplierId={supplier.id} />,
    },
    {
      key: 'receipts',
      label: (
        <span className="flex items-center gap-1.5">
          <HistoryOutlined /> Lịch Sử Nhập Hàng
        </span>
      ),
      children: <SupplierReceiptsTab supplierId={supplier.id} />,
    },
    {
      key: 'returns',
      label: (
        <span className="flex items-center gap-1.5">
          <RollbackOutlined /> Trả Hàng NCC ({returnCount})
        </span>
      ),
      children: (
        <SupplierReturnsTab
          supplierCode={supplier.code}
          supplierName={supplier.name}
        />
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header with Name, Code, Status and Actions */}
      <SupplierDetailHeader
        supplier={supplier}
        isAccountant={isAccountant}
        isEditing={isEditing}
        onEditToggle={() => setIsEditing(true)}
        onToggleCooperation={() => setIsDeactivateModalOpen(true)}
        onBack={() => navigate('/suppliers')}
      />

      {/* 2. Main Tab Strip */}
      <Card className="border-border-divider bg-white p-0 overflow-hidden shadow-2xs">
        <div className="px-5 pt-3 border-b border-border-divider bg-bg-neutral/10">
          <Tabs
            activeKey={activeTab}
            onChange={(key) => {
              if (isEditing) {
                message.warning('Vui lòng lưu hoặc huỷ các thay đổi đang chỉnh sửa trước khi chuyển tab!');
                return;
              }
              setActiveTab(key);
            }}
            items={tabItems}
          />
        </div>
      </Card>

      {/* 3. UC-22 Cooperation Toggle Dialog */}
      <SupplierDeactivateModal
        open={isDeactivateModalOpen}
        onClose={() => setIsDeactivateModalOpen(false)}
        supplier={supplier}
        blockingOrders={blockingOrders}
        onConfirmDeactivate={handleConfirmDeactivate}
        onConfirmReactivate={handleConfirmReactivate}
      />
    </div>
  );
};
