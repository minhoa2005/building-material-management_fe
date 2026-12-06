import { createContext, useContext } from 'react';

export const PackagingUnitContext = createContext({name:'Hộp', code:'Hộp'});
export function usePackagingUnit() {
  return useContext(PackagingUnitContext);
}
