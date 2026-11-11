import React, { useState } from 'react';
import { Alert, Button } from '@shared/ui';
import { useCurrentRole, useHasPermission } from '@shared/hooks';
import { useReceivingDocumentQuery } from '../../../api/receivingApi';
import {
  useGetPurchaseOrderReceivingSummaryQuery,
  type ReceivingSummaryDocument,
  type ReceivingSummaryQuantity,
} from '../../../api/purchaseOrdersApi';
import { PurchaseOrderDocumentsTable } from '../PurchaseOrderDocumentsTable';
import { ReceivingTripList } from './ReceivingTripList';
import { ReceivingTripDetail } from './ReceivingTripDetail';

export interface ReceivingWorkspaceProps {
  poId: string;
  status: string;
  documents?: ReceivingSummaryDocument[];
  quantities?: ReceivingSummaryQuantity[];
  isSummaryLoading?: boolean;
}

export const ReceivingWorkspace: React.FC<ReceivingWorkspaceProps> = ({
  poId,
  status,
  documents,
  quantities,
  isSummaryLoading,
}) => {
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const role = useCurrentRole();

  const canRead = useHasPermission('goods_receipt_inspection:read');
  const canWrite = useHasPermission('goods_receipt_inspection:update') && role !== 'admin';
  const canCreate = useHasPermission('goods_receipt_inspection:create') && role !== 'admin';
  const canPost = useHasPermission('goods_receipt_inspection:post') && role !== 'admin';

  const shouldFetchSummary = canRead && (documents === undefined || quantities === undefined);
  const summaryQuery = useGetPurchaseOrderReceivingSummaryQuery(poId, {
    skip: !shouldFetchSummary,
  });

  const finalDocuments = documents ?? summaryQuery.data?.data.documents ?? [];
  const finalQuantities = quantities ?? summaryQuery.data?.data.quantities ?? [];
  const finalLoading = isSummaryLoading ?? summaryQuery.isLoading;

  const inspectionQuery = useReceivingDocumentQuery(
    { id: selectedTripId ?? '', kind: 'inspection' },
    { skip: !canRead || !selectedTripId || selectedTripId === 'new' }
  );

  if (!canRead) return null;

  // If no trip selected, render documents list and trips list
  if (!selectedTripId) {
    return (
      <div className="space-y-6">
        <PurchaseOrderDocumentsTable
          documents={finalDocuments}
          quantities={finalQuantities}
          isLoading={finalLoading}
          onSelectInspection={(id) => setSelectedTripId(id)}
        />
        <ReceivingTripList
          poId={poId}
          poStatus={status}
          canCreate={canCreate}
          onSelectTrip={(id) => setSelectedTripId(id)}
          onNewTrip={() => setSelectedTripId('new')}
        />
      </div>
    );
  }

  // If creating new trip
  if (selectedTripId === 'new') {
    return (
      <ReceivingTripDetail
        key="new-trip"
        poId={poId}
        canWrite={canCreate}
        canPost={canPost}
        onBack={() => setSelectedTripId(null)}
        onSaved={(newId) => setSelectedTripId(newId)}
      />
    );
  }

  // If loading existing trip
  if (inspectionQuery.isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Đang tải thông tin đợt nhận hàng...
      </div>
    );
  }

  if (inspectionQuery.error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không thể tải chi tiết đợt nhận hàng"
        action={
          <div className="flex gap-2">
            <Button size="small" onClick={() => inspectionQuery.refetch()}>
              Thử lại
            </Button>
            <Button size="small" onClick={() => setSelectedTripId(null)}>
              Quay lại danh sách
            </Button>
          </div>
        }
      />
    );
  }

  const doc = inspectionQuery.data?.data;
  if (!doc) return null;

  return (
    <ReceivingTripDetail
      key={`${doc._id}:${doc.version}`}
      poId={poId}
      document={doc}
      canWrite={canWrite}
      canPost={canPost}
      onBack={() => setSelectedTripId(null)}
      onSaved={(savedId) => setSelectedTripId(savedId)}
    />
  );
};
