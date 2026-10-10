import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, ExportOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import { useIssueRequestCreate } from './hooks/useIssueRequestCreate';
import { IssueRequestHeaderSection } from './components/IssueRequestHeaderSection';
import { IssueRequestLinesSection } from './components/IssueRequestLinesSection';
import { IssueRequestFooterBar } from './components/IssueRequestFooterBar';

export const IssueRequestCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  const {
    products,
    lots,
    warehouses,
    salesPolicy,
    selectedCustomerId,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    deliveryAddress,
    setDeliveryAddress,
    isCustomCustomer,
    handleSelectCustomer,
    selectedWarehouseId,
    setSelectedWarehouseId,
    currentWarehouse,
    suggestedWarehouse,
    deliveryDate,
    setDeliveryDate,
    priority,
    setPriority,
    deliveryMethod,
    setDeliveryMethod,
    generalNotes,
    setGeneralNotes,
    items,
    addLineItem,
    removeLineItem,
    updateLineItem,
    barcodeInput,
    setBarcodeInput,
    handleBarcodeSearch,
    getLineStockStatus,
    totals,
    isDirty,
    handleSaveDraft,
    handleSubmitRequest,
  } = useIssueRequestCreate();

  const handleBack = () => {
    if (isDirty || items.length > 0) {
      setCancelModalOpen(true);
    } else {
      navigate('/issue-requests');
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Top Navigation & Title Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-border-divider/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              leftIcon={<ArrowLeftOutlined />}
              className="!px-2 text-xs text-text-muted hover:text-brand"
            >
              Danh sách yêu cầu
            </Button>
            <span className="text-text-muted">•</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
              <ExportOutlined /> M-S07 • UC-84
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Tạo Yêu Cầu Xuất Kho
          </h1>
          <p className="text-xs text-text-secondary">
            Lập phiếu yêu cầu xuất gạch ốp lát giao công trình hoặc khách nhận tại kho. Tự động quy đổi số hộp, diện tích thực và kiểm tra tính sẵn sàng của lô gạch.
          </p>
        </div>

        {/* Policy hint banner */}
        <div className="rounded-xl border border-border-divider bg-bg-main p-3 text-xs text-text-muted max-w-sm">
          <div className="flex items-center gap-1.5 font-semibold text-text-main mb-1">
            <InfoCircleOutlined className="text-brand" />
            Chính sách bán hàng hiện tại:
          </div>
          <div className="text-[11px] space-y-0.5">
            <div>
              • Hao hụt gợi ý: <strong>{salesPolicy.suggestedLossRate ?? 5}%</strong> (áp dụng khi tính m²)
            </div>
            <div>
              • Đặt vượt tồn: <strong>{salesPolicy.allowOverStockOrder ? 'Cho phép' : 'Chặn gửi yêu cầu'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Group 1: Thông tin khách hàng & giao hàng */}
      <IssueRequestHeaderSection
        selectedCustomerId={selectedCustomerId}
        onSelectCustomer={handleSelectCustomer}
        customerName={customerName}
        onChangeCustomerName={setCustomerName}
        customerPhone={customerPhone}
        onChangeCustomerPhone={setCustomerPhone}
        deliveryAddress={deliveryAddress}
        onChangeDeliveryAddress={setDeliveryAddress}
        isCustomCustomer={isCustomCustomer}
        warehouses={warehouses}
        selectedWarehouseId={selectedWarehouseId}
        onChangeWarehouseId={setSelectedWarehouseId}
        suggestedWarehouse={suggestedWarehouse}
        deliveryDate={deliveryDate}
        onChangeDeliveryDate={setDeliveryDate}
        priority={priority}
        onChangePriority={setPriority}
        deliveryMethod={deliveryMethod}
        onChangeDeliveryMethod={setDeliveryMethod}
        generalNotes={generalNotes}
        onChangeGeneralNotes={setGeneralNotes}
      />

      {/* Group 2: Bảng dòng hàng & tính toán */}
      <IssueRequestLinesSection
        items={items}
        products={products}
        lots={lots}
        selectedWarehouseName={currentWarehouse.name}
        barcodeInput={barcodeInput}
        onChangeBarcodeInput={setBarcodeInput}
        onBarcodeSearch={handleBarcodeSearch}
        onAddLineItem={addLineItem}
        onRemoveLineItem={removeLineItem}
        onUpdateLineItem={updateLineItem}
        getLineStockStatus={getLineStockStatus}
      />

      {/* Footer bar with KPIs and Actions */}
      <IssueRequestFooterBar
        totalLines={totals.totalLines}
        totalBoxes={totals.totalBoxes}
        totalSqm={totals.totalSqm}
        totalWeightKg={totals.totalWeightKg}
        totalAmount={totals.totalAmount}
        isDirty={isDirty}
        onCancel={handleBack}
        onSaveDraft={handleSaveDraft}
        onSubmit={handleSubmitRequest}
      />

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Xác nhận huỷ bỏ thao tác"
        footer={
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setCancelModalOpen(false)}>
              Tiếp tục soạn
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCancelModalOpen(false);
                navigate('/issue-requests');
              }}
            >
              Xác nhận rời đi
            </Button>
          </div>
        }
      >
        <p className="text-sm text-text-secondary">
          Bạn có các thông tin sản phẩm và khách hàng chưa được lưu trên phiếu xuất kho này. Rời đi sẽ làm mất toàn bộ các thay đổi chưa lưu. Bạn có chắc chắn muốn huỷ không?
        </p>
      </Dialog>
    </div>
  );
};
