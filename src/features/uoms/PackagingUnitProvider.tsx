import type { ReactNode } from 'react';
import { PackagingUnitContext } from '@shared/hooks/usePackagingUnit';
import { packagingLabel } from '@shared/lib/packagingLabel';
import { uomsApi } from './api/uomsApi';

const unspecified = {name:'Đơn vị đóng gói', code:''};
export function PackagingUnitProvider({children}:{children:ReactNode}) {
  const {data} = uomsApi.usePackagingUnitQuery();
  return <PackagingUnitContext.Provider value={data ? {...data, name: packagingLabel(data.name)} : unspecified}>{children}</PackagingUnitContext.Provider>;
}
