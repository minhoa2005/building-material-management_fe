import { VoucherExport } from '@shared/components/VoucherExport';
import { useUnitName } from '@shared/lib/useUnitName';
import type { Document } from './api';

const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function dongInWords(value?: string) {
  if (!value || !/^\d+(?:\.0+)?$/.test(value)) return '';
  const groups = BigInt(value.split('.')[0]).toString().match(/\d{1,3}(?=(\d{3})*$)/g) || [];
  const words: string[] = [];
  groups.forEach((group, index) => {
    const n = Number(group);
    if (!n) return;
    const hundreds = Math.floor(n / 100), tens = Math.floor(n / 10) % 10, ones = n % 10;
    if (hundreds || index) words.push(digits[hundreds], 'trăm');
    if (tens > 1) words.push(digits[tens], 'mươi');
    else if (tens) words.push('mười');
    else if ((hundreds || index) && ones) words.push('lẻ');
    if (ones) words.push(ones === 1 && tens > 1 ? 'mốt' : ones === 5 && tens ? 'lăm' : digits[ones]);
    const power = groups.length - 1 - index;
    if (power % 3) words.push(power % 3 === 1 ? 'nghìn' : 'triệu');
    if (Math.floor(power / 3) && (power % 3 === 0 || !groups.slice(index + 1, index + 1 + power % 3).some(g => Number(g)))) {
      words.push(...Array<string>(Math.floor(power / 3)).fill('tỷ'));
    }
  });
  const result = (words.join(' ') || 'không') + ' đồng chẵn.';
  return result[0].toUpperCase() + result.slice(1);
}

export function SalesInvoice({ doc, status }: { doc: Document; status: string }) {
  const unitName = useUnitName();
  const customer = doc.header.customerName || doc.header.recipientName;
  return <VoucherExport data={{
    invoice: true, number: doc.documentNo, date: doc.createdAt, status, party: customer,
    address: doc.header.deliveryAddressSnapshot, note: customer && 'Bán hàng ' + customer,
    currency: doc.currencyCode, total: doc.orderAmount, amountWords: doc.currencyCode === 'VND' ? dongInWords(doc.orderAmount) : '',
    lines: doc.items.map(item => ({ id: item._id, name: item.productNameSnapshot, unit: unitName(item.enteredUnit),
      quantity: item.enteredQty, price: item.unitSellingPrice, amount: item.lineAmount })),
  }}/>;
}
