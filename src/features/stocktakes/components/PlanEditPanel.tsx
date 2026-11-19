import { ActionForm, errorText } from '@features/sales-execution';
import { Alert } from '@shared/ui';
import { useStocktakePlanningOptionsQuery, type Stocktake } from '../api';
import { PlanFields, planFieldsBody, toLocalInput } from './PlanFields';

/** Owner revises a PLANNED session; the server rejects stale versions and activated sessions. */
export function PlanEditPanel({ doc }: { doc: Stocktake }) {
  const options = useStocktakePlanningOptionsQuery();
  return <div className="space-y-4">
    {options.error && <Alert type="error" showIcon message={errorText(options.error)}/>}
    <ActionForm key={doc.version} title="Sửa kế hoạch kiểm kê" url={`/stocktakes/${doc.id}/update`} version={doc.version}
      initial={{
        plannedAt: toLocalInput(doc.header.plannedAt),
        reason: doc.header.reason,
        note: doc.note,
        scopeLocationIds: doc.header.scopeLocationIds,
        assignedCounterIds: doc.header.assignedCounterIds,
        scopeProductIds: doc.header.scope?.productIds ?? [],
      }}
      // Lot filters have no editor here; they are sent back unchanged so an update never drops them.
      prepare={v => planFieldsBody({ ...v, scopeBatchIds: doc.header.scope?.batchIds })}>
      <PlanFields options={options.data} lockedWarehouseId={doc.header.warehouseId}/>
    </ActionForm>
  </div>;
}
