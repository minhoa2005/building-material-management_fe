import { ActionForm } from '@shared/components/DocumentActionForm';
import { errorText } from '@shared/lib/documentError';
import { Alert } from '@shared/ui';
import { useStocktakePlanningOptionsQuery, type Stocktake } from '../api';
import { SlipFields, slipFieldsBody, toLocalInput } from './SlipFields';

/** Owner revises a PLANNED slip; the server rejects stale versions and activated slips. */
export function SlipEditPanel({ doc }: { doc: Stocktake }) {
  const options = useStocktakePlanningOptionsQuery();
  return <div className="space-y-4">
    {options.error && <Alert type="error" showIcon message={errorText(options.error)}/>}
    <ActionForm key={doc.version} title="Sửa phiếu kiểm kho" url={`/stocktakes/${doc.id}/update`} version={doc.version}
      initial={{
        plannedAt: toLocalInput(doc.header.plannedAt),
        reason: doc.header.reason,
        note: doc.note,
        scopeLocationIds: doc.header.scopeLocationIds,
        assignedCounterIds: doc.header.assignedCounterIds,
        scopeProductIds: doc.header.scope?.productIds ?? [],
      }}
      // Lot filters have no editor here; they are sent back unchanged so an update never drops them.
      prepare={v => slipFieldsBody({ ...v, scopeBatchIds: doc.header.scope?.batchIds })}>
      <SlipFields options={options.data} lockedWarehouseId={doc.header.warehouseId}/>
    </ActionForm>
  </div>;
}
