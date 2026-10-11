import {
  ClockCircleOutlined,
  PaperClipOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState, Tabs } from '@shared/ui';
import { CreateBatchModal } from '@features/owner/components';
import { useReceiptDetail } from './hooks/useReceiptDetail';
import { ReceiptDetailHeader } from './components/ReceiptDetailHeader';
import { ReceiptOverviewCards } from './components/ReceiptOverviewCards';
import { ReceiptDiscrepancyBanner } from './components/ReceiptDiscrepancyBanner';
import { ReceiptItemsTable } from './components/ReceiptItemsTable';
import { ReceiptAttachmentsTab } from './components/ReceiptAttachmentsTab';
import { ReceiptHistoryTab } from './components/ReceiptHistoryTab';
import { ReceiptStickyActionBar } from './components/ReceiptStickyActionBar';
import { ReceiptCompleteModal } from './components/ReceiptCompleteModal';
import { ReceiptCancelModal } from './components/ReceiptCancelModal';
import { ReceiptPrintModal } from './components/ReceiptPrintModal';

export const ReceiptDetailPage: React.FC = () => {
  const {
    navigate,
    receipt,
    isAccountant,
    isReadOnly,
    warehouseLocations,
    inspectionProgress,
    completionValidation,
    activeTab,
    setActiveTab,
    completeModalOpen,
    setCompleteModalOpen,
    cancelModalOpen,
    setCancelModalOpen,
    printModalOpen,
    setPrintModalOpen,
    createLotModalOpen,
    setCreateLotModalOpen,
    targetItemForLot,
    setTargetItemForLot,
    handleStartInspection,
    handleUpdateItem,
    handleSplitLine,
    handleDeleteSplitLine,
    handleAddAttachment,
    handleRemoveAttachment,
    handleSaveDraft,
    handleConfirmComplete,
    handleConfirmCancel,
  } = useReceiptDetail();

  if (!receipt) {
    return (
      <div className='w-full min-w-0 space-y-6 p-6'>
        <Card className='shadow-sm border border-slate-200 py-12'>
          <EmptyState
            description='Phiếu nhập kho yêu cầu không tồn tại hoặc đã bị xoá khỏi hệ thống.'
            action={
              <Button type='primary' onClick={() => navigate('/receipts')}>
                Quay lại danh sách phiếu nhập
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const tabItems = [
    {
      key: 'lines',
      label: (
        <span className='flex items-center gap-1.5'>
          <UnorderedListOutlined /> Dòng hàng & kiểm hàng ({receipt.items.length})
        </span>
      ),
      children: (
        <div className='space-y-4 pt-2'>
          <ReceiptDiscrepancyBanner receipt={receipt} />
          <ReceiptItemsTable
            items={receipt.items}
            canEdit={!isReadOnly}
            isAccountant={isAccountant}
            locations={warehouseLocations}
            onUpdateItem={handleUpdateItem}
            onSplitLine={handleSplitLine}
            onDeleteSplitLine={handleDeleteSplitLine}
            onRequestCreateLot={(item) => {
              setTargetItemForLot(item);
              setCreateLotModalOpen(true);
            }}
          />
        </div>
      ),
    },
    {
      key: 'attachments',
      label: (
        <span className='flex items-center gap-1.5'>
          <PaperClipOutlined /> Chứng từ đính kèm ({receipt.attachments.length})
        </span>
      ),
      children: (
        <div className='pt-2'>
          <ReceiptAttachmentsTab
            attachments={receipt.attachments}
            canEdit={!isReadOnly}
            onAddAttachment={handleAddAttachment}
            onRemoveAttachment={handleRemoveAttachment}
          />
        </div>
      ),
    },
    {
      key: 'history',
      label: (
        <span className='flex items-center gap-1.5'>
          <ClockCircleOutlined /> Lịch sử thao tác ({receipt.history.length})
        </span>
      ),
      children: (
        <div className='pt-2'>
          <ReceiptHistoryTab history={receipt.history} />
        </div>
      ),
    },
  ];

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header & Breadcrumb & Progress */}
      <ReceiptDetailHeader
        receipt={receipt}
        isAccountant={isAccountant}
        inspectionProgress={inspectionProgress}
      />

      {/* 2. Overview KPI Cards */}
      <ReceiptOverviewCards
        receipt={receipt}
        isAccountant={isAccountant}
      />

      {/* 3. Main Tabs */}
      <Card className='w-full shadow-sm border border-slate-200'>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as 'lines' | 'attachments' | 'history')}
          items={tabItems}
          className='w-full'
        />
      </Card>

      {/* 4. Sticky Action Bar */}
      <ReceiptStickyActionBar
        receipt={receipt}
        isReadOnly={isReadOnly}
        isAccountant={isAccountant}
        completionValidation={completionValidation}
        onSaveDraft={handleSaveDraft}
        onStartInspection={handleStartInspection}
        onRequestComplete={() => setCompleteModalOpen(true)}
        onRequestCancel={() => setCancelModalOpen(true)}
        onRequestPrint={() => setPrintModalOpen(true)}
      />

      {/* 5. Modals */}
      {completeModalOpen && (
        <ReceiptCompleteModal
          open={completeModalOpen}
          receipt={receipt}
          onCancel={() => setCompleteModalOpen(false)}
          onConfirm={handleConfirmComplete}
        />
      )}

      {cancelModalOpen && (
        <ReceiptCancelModal
          open={cancelModalOpen}
          receipt={receipt}
          onCancel={() => setCancelModalOpen(false)}
          onConfirm={handleConfirmCancel}
        />
      )}

      {printModalOpen && (
        <ReceiptPrintModal
          open={printModalOpen}
          receipt={receipt}
          onClose={() => setPrintModalOpen(false)}
        />
      )}

      {createLotModalOpen && (
        <CreateBatchModal
          open={createLotModalOpen}
          onClose={() => {
            setCreateLotModalOpen(false);
            setTargetItemForLot(null);
          }}
          onSuccess={(newProduct) => {
            if (targetItemForLot) {
              const productWithBatch = newProduct as { batchNumber?: string; colorTone?: string; calibre?: string };
              const lotNum = productWithBatch.batchNumber || newProduct.sku || `LO-${Date.now()}`;
              handleUpdateItem(targetItemForLot.id, {
                lotNumber: lotNum,
                colorTone: productWithBatch.colorTone || targetItemForLot.colorTone,
                calibre: productWithBatch.calibre || targetItemForLot.calibre,
              });
            }
            setCreateLotModalOpen(false);
            setTargetItemForLot(null);
          }}
        />
      )}
    </div>
  );
};
