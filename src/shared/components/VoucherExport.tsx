import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PrinterOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import './VoucherExport.css';

type Line = { id: string; name?: string; code?: string; unit?: string; quantity?: string; price?: string; amount?: string; note?: string };
export type Voucher = {
  invoice?: boolean; number: string; date?: string; status: string; party?: string; partyLabel?: string;
  address?: string; note?: string; currency?: string; total?: string; amountWords?: string; lines: Line[];
};
const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const number = (value?: string) => value == null || value === '' ? '' : numberFormat.format(value as unknown as number);

function VoucherSheet({ data }: { data: Voucher }) {
  const { invoice } = data;
  const date = data.date && new Date(data.date);
  const [day, month, year] = date && Number.isFinite(date.getTime()) ? dateFormat.format(date).split('/') : [];
  const columns = invoice
    ? ['STT', 'Mã hàng', 'Tên hàng', 'Đơn vị', 'Số lượng', 'Đơn giá', 'CK', 'Giá sau CK', 'Thành tiền', 'Ghi chú']
    : ['STT', 'Tên hàng hóa', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Ghi chú'];
  return <article className="voucher-sheet">
    {invoice && <header>Cửa hàng điện nước gạch ốp lát Tân Thương<br/>Phố Tân An, Xã Tân An, Yên Dũng, Bắc Giang<br/>Tel: 0344 449 888 - 0365 002 883</header>}
    <h2>{invoice ? 'HÓA ĐƠN BÁN HÀNG' : 'PHIẾU XUẤT KHO'}</h2>
    <p className="voucher-date">{day && `Ngày ${day} tháng ${month} năm ${year}`}</p>
    <section className="voucher-meta"><div>
      <p>{data.partyLabel || (invoice ? 'Tên khách hàng' : 'Bên mua')}: {data.party}</p>
      <p>Địa chỉ: {data.address}</p><p>{invoice ? 'Diễn giải' : 'Ghi chú'}: {data.note}</p>
    </div><div><p>Số: {data.number}</p><p>{data.status}</p>{invoice && <><p>Nợ: <span className="ml-8">Có:</span></p><p>Loại tiền: {data.currency}</p></>}</div></section>
    <table><thead><tr>{columns.map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{data.lines.map((line, index) => <tr key={line.id}>
        <td>{index + 1}</td>{invoice && <td>{line.code}</td>}<td>{line.name}</td><td>{line.unit}</td>
        <td className="amount">{number(line.quantity)}</td><td className="amount">{number(line.price)}</td>
        {invoice && <><td/><td className="amount">{number(line.price)}</td></>}
        <td className="amount">{number(line.amount)}</td><td>{line.note}</td>
      </tr>)}
      <tr><th colSpan={columns.length - 2}>{invoice ? 'Cộng' : 'Cộng tiền hàng'}</th><th className="amount">{number(data.total)}</th><td/></tr>
      </tbody></table>
    {invoice && <><p>Số tiền viết bằng chữ: <b>{data.amountWords}</b></p><p><i>Khi mua hàng cần kiểm tra chất lượng, số lượng, chủng loại hàng, đặc biệt đồ dễ vỡ.</i></p><p><i>Hàng trả lại không sứt mẻ, không dính vôi vữa, không ngấm nước.</i></p></>}
    <footer>{(invoice ? ['Người mua hàng', 'Người lập phiếu', 'Thủ kho'] : ['Lái xe', 'Người nhận', 'Kế toán']).map((label, i) => <div key={label}><b>{label}</b>{invoice && <p><i>{i === 2 ? '(Ký, họ tên, đóng dấu)' : '(Ký, họ tên)'}</i></p>}</div>)}</footer>
  </article>;
}

export function VoucherExport({ data }: { data: Voucher }) {
  const [open, setOpen] = useState(false);
  return <><Button variant="outline" leftIcon={<PrinterOutlined />} onClick={() => setOpen(true)}>Xuất phiếu</Button>
    {open && <><Dialog open title={data.invoice ? 'Xem trước hóa đơn bán hàng' : 'Xem trước phiếu xuất kho'} width={1000} onClose={() => setOpen(false)}
      footer={<Button onClick={() => window.print()} leftIcon={<PrinterOutlined />}>In / Lưu PDF</Button>}>
      <div className="overflow-x-auto"><VoucherSheet data={data}/></div>
    </Dialog>{createPortal(<div className="voucher-print"><VoucherSheet data={data}/></div>, document.body)}</>}
  </>;
}
