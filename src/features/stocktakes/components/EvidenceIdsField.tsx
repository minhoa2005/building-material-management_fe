import { Select } from '@shared/ui';
import { OBJECT_ID } from '../model';

type Props = { value?: string[]; onChange?: (value: string[]) => void; label: string };

// BACKEND GAP: no stocktake evidence upload/attach endpoint exists yet, so evidence
// is referenced by attachment id (status ATTACHED, owned by this stocktake and the
// current user). Replace this control with a file upload once the endpoint ships;
// the form value stays `string[]` of attachment ids.
export function EvidenceIdsField({ value, onChange, label }: Props) {
  return <Select<string[]> mode="tags" aria-label={label} value={value} tokenSeparators={[',', ' ']}
    placeholder="Dán mã tệp bằng chứng đã tải lên rồi nhấn Enter"
    onChange={ids => onChange?.(ids.filter(id => OBJECT_ID.test(id)))}/>;
}

export const evidenceRules = [{
  validator: (_: unknown, ids?: string[]) => (ids?.length ? Promise.resolve() : Promise.reject(new Error('Cần ít nhất một mã tệp bằng chứng hợp lệ'))),
}];
