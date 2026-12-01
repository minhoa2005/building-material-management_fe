import { WorkflowListPage } from './list/WorkflowListPage';
import { WorkflowDetailPage } from './detail/WorkflowDetailPage';
import { WorkflowCreatePage } from './create';

export const ReturnsListPage = () => <WorkflowListPage resource="customer-returns" />;
export const ReturnsCreatePage = () => <WorkflowCreatePage resource="customer-returns" />;
export const ReturnsEditPage = () => <WorkflowDetailPage resource="customer-returns" editDraft />;
export const ReturnsDetailPage = () => <WorkflowDetailPage resource="customer-returns" />;
export const FailedDeliveriesListPage = () => <WorkflowListPage resource="failed-deliveries" />;
export const FailedDeliveriesCreatePage = () => <WorkflowCreatePage resource="failed-deliveries" />;
export const FailedDeliveriesDetailPage = () => <WorkflowDetailPage resource="failed-deliveries" />;
