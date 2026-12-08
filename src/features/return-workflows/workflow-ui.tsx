import { useRef, useState } from 'react';
import { Button, Form, Input, Upload, message } from '@shared/ui';
import { vnToday } from '@shared/lib';
import { useWorkflowCommandMutation } from './api';

export type Resource = 'defects' | 'customer-returns' | 'supplier-returns' | 'failed-deliveries';
export const returnPlannedDateLabel = (supplier: boolean) => supplier ? 'Ngày dự kiến bàn giao' : 'Ngày khách dự kiến mang hàng đến';
export function customerLinePlannedDate(line: { details?: Record<string, string | null> }, legacyDate?: string) {
  return line.details?.plannedDate === undefined ? legacyDate : line.details.plannedDate ?? undefined;
}

export function ReturnPlannedDateField({ supplier, existingDate, fieldName, index, disabled }: {
  supplier: boolean; existingDate?: string; fieldName?: (string | number)[]; index?: number; disabled?: boolean;
}) {
  return <Form.Item name={fieldName ?? "plannedDate"} label={fieldName ? undefined : returnPlannedDateLabel(supplier)} className={fieldName ? "mb-0" : undefined} rules={[{
    validator: async (_, value?: string) => {
      if (value && value !== existingDate && value < vnToday()) throw new Error('Ngày hẹn không được trước hôm nay.');
    },
  }]}>
    <Input type="date" min={existingDate && existingDate < vnToday() ? existingDate : vnToday()} disabled={disabled}
      aria-label={index === undefined ? returnPlannedDateLabel(supplier) : `Ngày dự kiến mang đến dòng ${index + 1}`} />
  </Form.Item>;
}
export const paths: Record<Resource, string> = { defects: '/defective-goods', 'customer-returns': '/returns', 'supplier-returns': '/supplier-returns', 'failed-deliveries': '/failed-deliveries' };
export const titles: Record<Resource, string> = { defects: 'Hàng lỗi', 'customer-returns': 'Hàng khách trả', 'supplier-returns': 'Trả nhà cung cấp', 'failed-deliveries': 'Giao thất bại, hàng quay về' };
export const recordNames: Record<Resource, string> = { defects: 'báo cáo hàng lỗi', 'customer-returns': 'đề nghị khách trả hàng', 'supplier-returns': 'đề nghị trả hàng NCC', 'failed-deliveries': 'ghi nhận giao thất bại' };
export const createLabels: Record<Resource, string> = { defects: 'Lập báo cáo hàng lỗi', 'customer-returns': 'Tạo đề nghị khách trả hàng', 'supplier-returns': 'Tạo đề nghị trả hàng NCC', 'failed-deliveries': 'Ghi nhận giao thất bại' };
const labels: Record<string, string> = { DRAFT: 'Bản nháp', PENDING_APPROVAL: 'Chờ chủ cửa hàng duyệt', REVISION_REQUIRED: 'Trả lại để sửa', CANCELLED: 'Đã hủy', OPEN: 'Đang mở', INSPECTED: 'Đã kiểm tra', ACCEPTED: 'Đã chấp nhận', REJECTED: 'Đã từ chối', PARTIAL: 'Còn xử lý một phần', RECEIVED: 'Đã nhận', CLOSED: 'Đã đóng', AGREEMENT_PENDING: 'Chờ thỏa thuận NCC', READY: 'Sẵn sàng xuất', DISPATCHED: 'Đã xuất trả', ACKNOWLEDGED: 'Đã ghi biên nhận', COMPLETED: 'Hoàn tất', APPROVED: 'Đã duyệt', SUBMITTED: 'Chờ duyệt', POSTED: 'Đã ghi sổ', REFUSED: 'NCC từ chối toàn bộ', GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn', CASE_REVIEW: 'Đủ thông tin để xét', PENDING: 'Cần bổ sung thông tin', INELIGIBLE: 'Không đủ điều kiện', NONE: 'Không hỏng', CUSTOMER: 'Do khách', SUPPLIER: 'Do NCC', OTHER: 'Nguyên nhân khác', UNKNOWN: 'Chưa rõ', SUPERSEDED: 'Đã được đính chính', RECORDED: 'Đã ghi nhận', VERIFIED: 'Đã xác minh', DISPUTED: 'Đang đối chiếu', SCRAP: 'Hủy hàng', REGRADE: 'Đổi phẩm cấp', RELEASE: 'Giải phóng hàng' };
export const status = (value: string) => labels[value] || value;
const statusColors: Record<string, string> = {
  OPEN: 'blue',
  INSPECTED: 'cyan',
  ACCEPTED: 'success',
  REJECTED: 'error',
  PARTIAL: 'warning',
  RECEIVED: 'purple',
  CLOSED: 'default',
  PENDING_APPROVAL: 'warning',
  REVISION_REQUIRED: 'warning',
  AGREEMENT_PENDING: 'warning',
  READY: 'processing',
  DISPATCHED: 'geekblue',
  ACKNOWLEDGED: 'cyan',
  COMPLETED: 'success',
  APPROVED: 'success',
  SUBMITTED: 'gold',
  POSTED: 'success',
  REFUSED: 'error',
  GOOD: 'success',
  DAMAGED: 'error',
  BLOCKED: 'volcano',
  CASE_REVIEW: 'processing',
  PENDING: 'warning',
  INELIGIBLE: 'error',
  NONE: 'default',
  CUSTOMER: 'warning',
  SUPPLIER: 'orange',
  RECORDED: 'blue',
  VERIFIED: 'success',
  DISPUTED: 'warning',
  SCRAP: 'error',
  REGRADE: 'warning',
  RELEASE: 'success',
};
export const statusColor = (value: string) => statusColors[value] || 'default';
export const errorText = (error: unknown): string => {
  const e = error as { data?: { message?: string }; message?: string };
  return e?.data?.message || e?.message || 'Không tải được dữ liệu. Kiểm tra kết nối và thử lại.';
};
export const required = [{ required: true, message: 'Vui lòng nhập thông tin này' }];
export type Values = Record<string, unknown> & { lines?: Record<string, string>[] };
export async function fileFingerprint(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
const validFile = (file: File) => {
  if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)) { message.error('Chọn ảnh PNG, JPEG hoặc tài liệu PDF.'); return false; }
  if (file.size > 5 * 1024 * 1024) { message.error('Tệp vượt 5 MB. Hãy chọn tệp nhỏ hơn.'); return false; }
  return true;
};
export function EvidenceFile({ value, onChange, label = 'Chọn ảnh hoặc PDF chứng cứ' }: { value?: File; onChange: (file?: File) => void; label?: string }) {
  return <Upload accept="image/png,image/jpeg,application/pdf" maxCount={1} fileList={value ? [{ uid: value.name, name: value.name, status: 'done' }] : []}
    beforeUpload={file => { if (validFile(file)) onChange(file); return false; }} onRemove={() => { onChange(undefined); }}>
    <Button>{label}</Button><span className="ml-3">PNG, JPEG hoặc PDF, tối đa 5 MB</span>
  </Upload>;
}
export function useEvidenceCommandVersion(documentVersion: number) {
  const uploadedVersion = useRef(documentVersion);
  const commandVersion = () => Math.max(documentVersion, uploadedVersion.current);
  const recordUpload = (ownerRevision?: number) => {
    // A gap can contain a business change by another user. Only advance across our own upload.
    if (ownerRevision === commandVersion()) uploadedVersion.current = ownerRevision + 1;
  };
  return { commandVersion, recordUpload };
}

export function EvidenceUpload({ documentId, onUploaded }: { documentId: string; onUploaded?: (id?: string, ownerRevision?: number) => void }) {
  const [mutate, state] = useWorkflowCommandMutation();
  const [filename, setFilename] = useState('');
  return <div className="space-y-2"><Upload accept="image/png,image/jpeg,application/pdf" showUploadList={false} disabled={state.isLoading} beforeUpload={async file => {
    if (!validFile(file)) return false;
    const body = new FormData(); body.append('file', file);
    try { const result = await mutate({ path: `return-workflows/${documentId}/evidence`, body }).unwrap(); onUploaded?.(result.data?._id, result.data?.ownerRevision); setFilename(file.name); message.success('Đã lưu chứng cứ'); } catch (error) { message.error(errorText(error)); }
    return false;
  }}><Button type="default" loading={state.isLoading}>Thêm chứng cứ</Button></Upload>{filename && <p>Đã lưu: {filename}</p>}</div>;
}
export function historyNote(value: string) { try { const details = JSON.parse(value) as { note?: string; reason?: string; reconciliationNote?: string }; return details.note || details.reason || details.reconciliationNote || ''; } catch { return value; } }
