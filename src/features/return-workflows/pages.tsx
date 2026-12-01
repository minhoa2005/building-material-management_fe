import { WorkflowListPage } from './list/WorkflowListPage';
import { WorkflowDetailPage } from './detail/WorkflowDetailPage';
import { WorkflowCreatePage } from './create';

export { WorkflowListPage, WorkflowDetailPage };
export { ExternalReferencesPage } from './external';
export { WorkflowTracePage } from './trace';

export const DefectsListPage = () => <WorkflowListPage resource="defects" />;
export const DefectsCreatePage = () => <WorkflowCreatePage resource="defects" />;
export const DefectsDetailPage = () => <WorkflowDetailPage resource="defects" />;
export const SupplierReturnsListPage = () => <WorkflowListPage resource="supplier-returns" />;
export const SupplierReturnsCreatePage = () => <WorkflowCreatePage resource="supplier-returns" />;
export const SupplierReturnsEditPage = () => <WorkflowDetailPage resource="supplier-returns" editDraft />;
export const SupplierReturnsDetailPage = () => <WorkflowDetailPage resource="supplier-returns" />;
