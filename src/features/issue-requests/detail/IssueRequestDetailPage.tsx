import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';
import { useIssueRequestDetail } from './hooks/useIssueRequestDetail';
import { IssueRequestDetailHeader } from './components/IssueRequestDetailHeader';
import { IssueRequestGeneralBlock } from './components/IssueRequestGeneralBlock';
import { IssueRequestProcessingBlock } from './components/IssueRequestProcessingBlock';
import { IssueRequestLinesTable } from './components/IssueRequestLinesTable';
import { IssueRequestHistoryTab } from './components/IssueRequestHistoryTab';
import { IssueRequestCancelModal } from './components/IssueRequestCancelModal';
import { IssueRequestPrintModal } from './components/IssueRequestPrintModal';

export const IssueRequestDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    request,
    currentUser,
    activeTab,
    setActiveTab,
    cancelModalOpen,
    setCancelModalOpen,
    printModalOpen,
    setPrintModalOpen,
    getLineAvailableStock,
    handleSendRequest,
    handleConfirmCancel,
    handleReplicate,
    handleBuyAdditional,
    handleCreateReturn,
    handleNavigatePicking,
  } = useIssueRequestDetail();

  // If request not found
  if (!request) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 rounded-xl border border-border-divider bg-bg-main shadow-2xs">
          <ExclamationCircleOutlined className="text-4xl text-status-warning" />
          <h2 className="text-xl font-bold text-text-main">
            Không tìm thấy thông tin yêu cầu xuất kho!
          </h2>
          <p className="text-xs text-text-secondary max-w-md">
            Mã yêu cầu này có thể không tồn tại hoặc đã bị xoá khỏi hệ thống. Vui lòng kiểm tra lại danh sách yêu cầu.
          </p>
          <Button
            variant="primary"
            onClick={() => navigate('/issue-requests')}
            leftIcon={<ArrowLeftOutlined />}
          >
            Quay lại danh sách
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header with Title, Status & Actions */}
      <IssueRequestDetailHeader
        request={request}
        userRole={currentUser?.role}
        onSendRequest={handleSendRequest}
        onOpenCancelModal={() => setCancelModalOpen(true)}
        onPrint={() => setPrintModalOpen(true)}
        onReplicate={handleReplicate}
        onBuyAdditional={handleBuyAdditional}
        onCreateReturn={handleCreateReturn}
        onNavigatePicking={handleNavigatePicking}
      />

      {/* 2. General Information Block */}
      <IssueRequestGeneralBlock request={request} />

      {/* 3. Processing Block (Warehouse picker, status, return-to-sales or cancel reasons) */}
      <IssueRequestProcessingBlock
        request={request}
        userRole={currentUser?.role}
      />

      {/* 4. Tab Navigation (Dòng hàng / Lịch sử) */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-border-divider/70">
          <button
            type="button"
            onClick={() => setActiveTab('lines')}
            className={`flex items-center gap-2 pb-3 px-3 text-xs font-bold transition-colors border-b-2 -mb-[1px] ${
              activeTab === 'lines'
                ? 'border-brand text-brand'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            <FileTextOutlined /> Danh Sách Dòng Hàng ({request.items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 pb-3 px-3 text-xs font-bold transition-colors border-b-2 -mb-[1px] ${
              activeTab === 'history'
                ? 'border-brand text-brand'
                : 'border-transparent text-text-muted hover:text-text-main'
            }`}
          >
            <HistoryOutlined /> Lịch Sử Chuyển Trạng Thái (
            {request.history?.length ?? 0})
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'lines' ? (
          <IssueRequestLinesTable
            request={request}
            getLineAvailableStock={getLineAvailableStock}
          />
        ) : (
          <IssueRequestHistoryTab request={request} />
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      <IssueRequestCancelModal
        open={cancelModalOpen}
        requestNumber={request.code}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
      />

      {/* Print Preview Modal */}
      <IssueRequestPrintModal
        open={printModalOpen}
        request={request}
        onClose={() => setPrintModalOpen(false)}
      />
    </div>
  );
};
