import { createContext, useContext } from 'react';
import { UNIT } from '../lib/fixedUnits';

export const PackagingUnitContext = createContext<{ name: string; code: string }>({
  name: UNIT.CARTON,
  code: UNIT.CARTON,
});
export function usePackagingUnit() {
  return useContext(PackagingUnitContext);
}
