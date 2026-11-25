import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { ActionForm } from '@shared/components/DocumentActionForm';
import { errorText } from '@shared/lib/documentError';
import { Alert, Breadcrumb, Button } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useStocktakePlanningOptionsQuery } from '../api';
import { PlanFormFields, planCreateBody } from './components/PlanFormFields';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';

/** Owner defines a recurring stocktake plan; slips are generated from it later. */
export function StocktakePlanCreatePage() {
  const navigate = useNavigate();
  const allowed = useHasPermission('stocktake:create');
  const options = useStocktakePlanningOptionsQuery(undefined, { skip: !allowed });
  if (!allowed) return <main className={pageClass}><Alert type="warning" showIcon message="Chỉ Chủ cửa hàng được lập kế hoạch kiểm kê."/></main>;
  return <main className={pageClass}>
    <Button type="link" to="/stocktake-plans" icon={<ArrowLeftOutlined/>} className="!px-0">Danh sách kế hoạch kiểm kê</Button>
    <Breadcrumb items={[{ title: <Link to="/stocktakes">Kiểm kê</Link> }, { title: <Link to="/stocktake-plans">Kế hoạch kiểm kê</Link> }, { title: 'Lập kế hoạch' }]}/>
    <h1 className="text-2xl font-semibold">Lập kế hoạch kiểm kê</h1>
    <Alert type="info" showIcon message="Kế hoạch chỉ ghi nhớ kiểm cái gì, bao lâu một lần và ai đếm. Kế hoạch không khóa vị trí và không đổi tồn kho; phiếu kiểm kho được tạo từ kế hoạch khi đến hạn."/>
    {options.error && <Alert type="error" showIcon message={errorText(options.error)}/>}
    <ActionForm title="Tạo kế hoạch kiểm kê" url="/stocktake-plans" initial={{ reminderDays: '7' }} prepare={planCreateBody} onDone={id => navigate('/stocktake-plans/' + id)}>
      <PlanFormFields options={options.data}/>
    </ActionForm>
  </main>;
}
