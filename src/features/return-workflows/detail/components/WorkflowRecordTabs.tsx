import { Button, Card, Empty, Space, Tabs, Tag, message } from '@shared/ui';
import { type WorkflowDocument, useLazyWorkflowEvidenceQuery } from '../../api';
import { EvidenceUpload, errorText, historyNote, status, statusColor } from '../../workflow-ui';

export function WorkflowRecordTabs({ doc, canUploadEvidence, onUploaded }: {
  doc: WorkflowDocument;
  canUploadEvidence: boolean;
  onUploaded: () => void;
}) {
  const [getEvidence] = useLazyWorkflowEvidenceQuery();
  return <Card className="rounded-xl border-border-divider shadow-xs">
    <Tabs defaultActiveKey="evidence" items={[
      { key: 'evidence', label: `Chứng cứ (${doc.evidence?.length || 0})`, children: <div className="space-y-4">
        {!doc.evidence?.length && <Empty description="Chưa có chứng cứ" />}

        <Space wrap>
          {doc.evidence?.map((x, i) => (
            <Button
              key={x._id || x.id}
              onClick={async () => {
                try {
                  const result = await getEvidence({ id: doc._id, evidenceId: x._id || x.id || '' }).unwrap();
                  window.open(result.url, '_blank', 'noopener,noreferrer');
                } catch (error) {
                  message.error(errorText(error));
                }
              }}
            >
              {x.originalName || `${x.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh'} ${i + 1}`}
            </Button>
          ))}
        </Space>
        <div className="mt-4">
          {canUploadEvidence && <EvidenceUpload documentId={doc._id} onUploaded={onUploaded} />}
        </div>

      </div> },
      { key: 'documents', label: `Chứng từ liên quan (${doc.linkedDocuments?.length || 0})`, children: <div>
        {!doc.linkedDocuments?.length && <Empty description="Chưa có chứng từ liên quan" />}

        {doc.linkedDocuments?.map((x, i) => (
          <div key={i} className="py-2 border-b border-border-divider last:border-b-0">
            <span className="font-medium">{x.document?.documentNo}</span> · {x.relationCode} ·{' '}
            <Tag color={statusColor(x.document?.workflowStatus || '')}>{status(x.document?.workflowStatus || '')}</Tag>
            <div className="ml-4 mt-1 text-sm text-text-secondary">
              {x.lines?.map((line) => (
                <div key={line._id}>
                  {line.productNameSnapshot} · {line.qtyBase} · {line.details?.outcome}
                </div>
              ))}
              {x.document?.acknowledgements?.map((ack) => (
                <div key={ack._id}>
                  Biên nhận {ack.documentNo} ·{' '}
                  <Tag color={statusColor(ack.workflowStatus)}>{status(ack.workflowStatus)}</Tag> ·{' '}
                  {ack.lines?.map((line) => `${line.qtyBase} ${line.details?.outcome}`).join(', ')}
                </div>
              ))}
            </div>
          </div>
        ))}

      </div> },
      { key: 'history', label: `Lịch sử (${doc.history?.length || 0})`, children: <div>
        {!doc.history?.length && <Empty description="Chưa có lịch sử thao tác" />}

        {doc.history?.map((x, i) => (
          <p key={i} className="py-1 border-b border-border-divider last:border-b-0 text-sm">
            {new Date(x.eventAt).toLocaleString('vi-VN')} · <span className="font-medium">{x.action}</span> ·{' '}
            {historyNote(x.details)}
          </p>
        ))}

      </div> },
    ]} />
  </Card>;
}
