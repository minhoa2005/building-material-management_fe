import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PrinterOutlined } from '@ant-design/icons';
import { Alert, Button } from '@shared/ui';
import { errorText } from '@features/sales-execution';
import { useLazyStocktakeCountSheetQuery, type CountSheet } from '../countSheetApi';
import { CountSheetDocument } from './CountSheetDocument';
import './countSheet.css';

const PRINTING_CLASS = 'count-sheet-printing';

/**
 * Print action for the blind count sheet. The sheet is fetched on click, then
 * mounted directly under `<body>` only while the browser prints, so the print
 * stylesheet can hide the rest of the app without affecting other print flows.
 * Printing is read-only: a failed fetch is simply retried.
 */
export function CountSheetPrint({ stocktakeId }: { stocktakeId: string }) {
  const [load, { isFetching, error }] = useLazyStocktakeCountSheetQuery();
  const [sheet, setSheet] = useState<CountSheet>();

  const requestSheet = async () => {
    const result = await load(stocktakeId, false);
    if (result.data) setSheet(result.data);
  };

  useEffect(() => {
    if (!sheet) return;
    const finish = () => setSheet(undefined);
    window.addEventListener('afterprint', finish, { once: true });
    document.documentElement.classList.add(PRINTING_CLASS);
    window.print();
    return () => {
      window.removeEventListener('afterprint', finish);
      document.documentElement.classList.remove(PRINTING_CLASS);
    };
  }, [sheet]);

  return <div className="space-y-4">
    <Button variant="secondary" leftIcon={<PrinterOutlined/>} loading={isFetching} onClick={requestSheet}>In phiếu đếm</Button>
    {error && !isFetching && <Alert type="error" showIcon message={errorText(error)}
      action={<Button size="sm" variant="outline" onClick={requestSheet}>Thử lại</Button>}/>}
    {sheet && createPortal(<div className="count-sheet-print"><CountSheetDocument sheet={sheet}/></div>, document.body)}
  </div>;
}
