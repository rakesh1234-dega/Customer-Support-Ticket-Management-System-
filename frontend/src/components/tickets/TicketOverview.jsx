import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { ROLES, TICKET_STATUS } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import { PriorityBadge } from '../common/PriorityBadge';
import { StatusBadge } from '../common/StatusBadge';
import { AttachmentList, AttachmentPicker } from './AttachmentSection';
import { SlaBadge } from './SlaBadge';

export function TicketOverview({
  ticket,
  onUploadAttachments,
  onDeleteAttachment,
  uploadingAttachments = false,
  removingFileId = '',
}) {
  const { user } = useAuth();
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showUploader, setShowUploader] = useState(false);

  if (!ticket) return null;

  const canModifyAttachments =
    Boolean(onUploadAttachments) &&
    !ticket.isDeleted &&
    ticket.status !== TICKET_STATUS.CLOSED;

  const canRemoveFile = (att) => {
    if (!onDeleteAttachment || ticket.isDeleted) return false;
    if (ticket.status === TICKET_STATUS.CLOSED && user?.role !== ROLES.ADMIN) return false;
    const uploaderId = att.uploadedBy?._id || att.uploadedBy;
    return user?.role === ROLES.ADMIN || uploaderId === user?._id;
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFiles.length) return;
    const ok = await onUploadAttachments(selectedFiles);
    if (ok !== false) {
      setSelectedFiles([]);
      setShowUploader(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <span
            className="ticket-number-link"
            style={{ fontSize: '0.85rem', display: 'inline-block', marginBottom: '0.25rem' }}
          >
            {ticket.ticketNumber}
          </span>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{ticket.subject}</h2>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {ticket.reopenCount > 0 ? (
            <span className="badge badge-warning">Reopened {ticket.reopenCount}×</span>
          ) : null}
          <SlaBadge ticket={ticket} />
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>

      <div className="card-body">
        <p style={{ whiteSpace: 'pre-wrap', color: 'var(--color-text-primary)' }}>
          {ticket.description}
        </p>

        <div className="meta-list">
          <div>
            <div className="meta-item-label">Category</div>
            <div className="meta-item-value">{ticket.category}</div>
          </div>
          <div>
            <div className="meta-item-label">Customer</div>
            <div className="meta-item-value">
              {ticket.createdBy?.name || 'Customer'}
              {ticket.createdBy?.email ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                  {ticket.createdBy.email}
                </div>
              ) : null}
            </div>
          </div>
          <div>
            <div className="meta-item-label">Assigned Employee</div>
            <div className="meta-item-value">
              {ticket.assignedTo?.name || (
                <span style={{ color: 'var(--color-text-muted)' }}>Unassigned</span>
              )}
            </div>
          </div>
          <div>
            <div className="meta-item-label">Created</div>
            <div className="meta-item-value">{formatDateTime(ticket.createdAt)}</div>
          </div>
          <div>
            <div className="meta-item-label">Last Updated</div>
            <div className="meta-item-value">{formatDateTime(ticket.updatedAt)}</div>
          </div>
        </div>

        {(ticket.attachments?.length > 0 || canModifyAttachments) ? (
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.88rem' }}>
                Attachments ({ticket.attachments?.length || 0})
              </strong>
              {canModifyAttachments ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setShowUploader((prev) => !prev);
                    setSelectedFiles([]);
                  }}
                >
                  {showUploader ? 'Cancel Upload' : '+ Add Files'}
                </button>
              ) : null}
            </div>

            {showUploader ? (
              <form onSubmit={handleUploadSubmit} className="form-stack" style={{ marginTop: '0.75rem' }}>
                <AttachmentPicker
                  files={selectedFiles}
                  onChange={setSelectedFiles}
                  disabled={uploadingAttachments}
                  label="Upload Photos, Screenshots, or PDF"
                />
                <div>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={uploadingAttachments || !selectedFiles.length}
                  >
                    {uploadingAttachments ? 'Uploading...' : 'Upload Attachment(s)'}
                  </button>
                </div>
              </form>
            ) : null}

            <AttachmentList
              attachments={ticket.attachments || []}
              canRemove={canRemoveFile}
              onRemove={onDeleteAttachment}
              removingId={removingFileId}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
