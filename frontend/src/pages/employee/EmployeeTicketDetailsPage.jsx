import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { CommentThread } from '../../components/tickets/CommentThread';
import { ResolutionPanel } from '../../components/tickets/ResolutionPanel';
import { TicketMetaSidebar } from '../../components/tickets/TicketMetaSidebar';
import { TicketOverview } from '../../components/tickets/TicketOverview';
import { useTicketDetail } from '../../hooks/useTicketDetail';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { TICKET_STATUS } from '../../utils/constants';

export function EmployeeTicketDetailsPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const {
    ticket,
    comments,
    resolution,
    loading,
    error,
    setError,
    reload,
    commentSubmitting,
    uploadingAttachments,
    removingFileId,
    addComment,
    editComment,
    deleteComment,
    uploadAttachments,
    deleteAttachment,
  } = useTicketDetail(id);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [startDialogOpen, setStartDialogOpen] = useState(false);

  const handleStartProgress = async () => {
    setUpdatingStatus(true);
    setError('');
    try {
      await ticketService.updateTicketStatus(id, TICKET_STATUS.IN_PROGRESS);
      showToast('Ticket status updated to IN_PROGRESS.', 'success');
      setStartDialogOpen(false);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading ticket workspace..." />;

  const isAssigned = ticket?.status === TICKET_STATUS.ASSIGNED;
  const canResolve =
    ticket?.status === TICKET_STATUS.IN_PROGRESS || ticket?.status === TICKET_STATUS.ASSIGNED;
  const wasRejected = resolution?.status === 'REJECTED';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Assigned Ticket Details</h1>
          <p className="page-subtitle">
            Investigate the complaint, add internal team notes or replies, upload attachments, and resolve.
          </p>
        </div>
        <div className="header-actions">
          {isAssigned ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStartDialogOpen(true)}
            >
              Accept & Start Working
            </button>
          ) : null}

          {canResolve ? (
            <Link to={`/employee/tickets/${id}/resolve`} className="btn btn-success">
              {wasRejected ? 'Submit Revised Resolution' : 'Submit Resolution'}
            </Link>
          ) : null}

          <Link to={`/employee/tickets/${id}/comments`} className="btn btn-secondary">
            Comments View
          </Link>
          <Link to="/employee/tickets" className="btn btn-secondary">
            Back to Queue
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {ticket ? (
        <div className="two-col-grid">
          <div className="form-stack">
            <TicketOverview
              ticket={ticket}
              onUploadAttachments={uploadAttachments}
              onDeleteAttachment={deleteAttachment}
              uploadingAttachments={uploadingAttachments}
              removingFileId={removingFileId}
            />
            <ResolutionPanel resolution={resolution} ticketStatus={ticket.status} />
            <CommentThread
              comments={comments}
              ticketStatus={ticket.status}
              onAddComment={addComment}
              onEditComment={editComment}
              onDeleteComment={deleteComment}
              isSubmitting={commentSubmitting}
            />
          </div>

          <div className="form-stack">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Workflow Actions</h3>
              </div>
              <div className="card-body form-stack">
                {isAssigned ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setStartDialogOpen(true)}
                  >
                    Move Status to IN_PROGRESS
                  </button>
                ) : null}

                {canResolve ? (
                  <Link to={`/employee/tickets/${id}/resolve`} className="btn btn-success">
                    {wasRejected ? 'Submit Revised Resolution' : 'Open Resolution Form'}
                  </Link>
                ) : (
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                    {ticket.status === TICKET_STATUS.RESOLVED
                      ? 'Resolution submitted. Waiting for customer confirmation.'
                      : 'This ticket has been closed.'}
                  </p>
                )}
              </div>
            </div>

            <TicketMetaSidebar ticket={ticket} onUpdated={reload} onError={setError} />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={startDialogOpen}
        title="Start Working on Ticket"
        message="Change this ticket status from ASSIGNED to IN_PROGRESS and notify the activity log?"
        confirmLabel="Start Investigation"
        confirmVariant="primary"
        isSubmitting={updatingStatus}
        onConfirm={handleStartProgress}
        onCancel={() => setStartDialogOpen(false)}
      />
    </div>
  );
}
