import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Modal } from '../../components/common/Modal';
import { CommentThread } from '../../components/tickets/CommentThread';
import { ResolutionPanel } from '../../components/tickets/ResolutionPanel';
import { TicketMetaSidebar } from '../../components/tickets/TicketMetaSidebar';
import { TicketOverview } from '../../components/tickets/TicketOverview';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import { useTicketDetail } from '../../hooks/useTicketDetail';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { TICKET_PRIORITIES, TICKET_STATUS } from '../../utils/constants';
import { validateTicketForm } from '../../utils/validators';

const LIFECYCLE_STEPS = [
  { key: TICKET_STATUS.OPEN, label: 'Submitted' },
  { key: TICKET_STATUS.ASSIGNED, label: 'Assigned' },
  { key: TICKET_STATUS.IN_PROGRESS, label: 'In Progress' },
  { key: TICKET_STATUS.RESOLVED, label: 'Resolved' },
  { key: TICKET_STATUS.CLOSED, label: 'Closed' },
];

function TicketLifecycleStepper({ status }) {
  const currentIdx = LIFECYCLE_STEPS.findIndex((s) => s.key === status);
  return (
    <div className="ticket-stepper" aria-label="Ticket Progress">
      {LIFECYCLE_STEPS.map((step, index) => {
        const isDone = currentIdx > index || status === TICKET_STATUS.CLOSED;
        const isCurrent = currentIdx === index && status !== TICKET_STATUS.CLOSED;
        return (
          <div
            key={step.key}
            className={`stepper-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
          >
            <span className="stepper-badge">{isDone ? '✓' : index + 1}</span>
            <span>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function CustomerTicketDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { categories } = useSystemSettings();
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

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ subject: '', description: '', category: '', priority: '' });
  const [editErrors, setEditErrors] = useState({});
  const [editApiError, setEditApiError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const handleOpenEdit = () => {
    setEditForm({
      subject: ticket.subject || '',
      description: ticket.description || '',
      category: ticket.category || categories[0],
      priority: ticket.priority || 'MEDIUM',
    });
    setEditErrors({});
    setEditApiError('');
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const errors = validateTicketForm(editForm);
    if (Object.keys(errors).length) {
      setEditErrors(errors);
      return;
    }
    setSavingEdit(true);
    setEditApiError('');
    try {
      await ticketService.updateTicket(id, {
        subject: editForm.subject.trim(),
        description: editForm.description.trim(),
        category: editForm.category,
        priority: editForm.priority,
      });
      showToast('Ticket updated successfully.', 'success');
      setEditModalOpen(false);
      await reload();
    } catch (err) {
      setEditApiError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCloseWithRating = async (payload) => {
    try {
      await ticketService.closeTicket(id, payload);
      showToast('Ticket confirmed and closed.', 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleRejectResolution = async (reason) => {
    try {
      await ticketService.rejectResolution(id, reason);
      showToast('Resolution rejected and returned to support.', 'info');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleRateTicket = async (payload) => {
    try {
      await ticketService.rateTicket(id, payload);
      showToast('Thank you for your feedback!', 'success');
      await reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleReopenTicket = async (reason) => {
    try {
      await ticketService.reopenTicket(id, reason);
      showToast('Ticket reopened.', 'info');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await reload();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await ticketService.deleteTicket(id);
      window.dispatchEvent(new Event('stms:tickets-updated'));
      showToast('Ticket deleted.', 'info');
      navigate('/customer/tickets');
    } catch (err) {
      setError(err.message);
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading ticket details..." />;

  const isOpen = ticket?.status === TICKET_STATUS.OPEN;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ticket Details</h1>
          <p className="page-subtitle">Review updates, attach files, communicate with support, and manage resolution.</p>
        </div>
        <div className="header-actions">
          {isOpen ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={handleOpenEdit}>
                Edit Ticket
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setDeleteDialogOpen(true)}
              >
                Delete
              </button>
            </>
          ) : null}
          <Link to="/customer/tickets" className="btn btn-secondary">
            Back to My Tickets
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {ticket ? (
        <>
          <TicketLifecycleStepper status={ticket.status} />
          <div className="two-col-grid">
            <div className="form-stack">
              <TicketOverview
                ticket={ticket}
                onUploadAttachments={uploadAttachments}
                onDeleteAttachment={deleteAttachment}
                uploadingAttachments={uploadingAttachments}
                removingFileId={removingFileId}
              />
              <ResolutionPanel
                resolution={resolution}
                ticketStatus={ticket.status}
                canClose
                canReopen
                onCloseWithRating={handleCloseWithRating}
                onRejectResolution={handleRejectResolution}
                onRateTicket={handleRateTicket}
                onReopenTicket={handleReopenTicket}
              />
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
              <TicketMetaSidebar ticket={ticket} onUpdated={reload} onError={setError} />
            </div>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title="Delete Open Ticket"
        message="Are you sure you want to remove this ticket from your active list? System audit logs remain safely preserved."
        confirmLabel="Delete Ticket"
        confirmVariant="danger"
        isSubmitting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />

      <Modal
        isOpen={editModalOpen}
        title="Edit Open Ticket"
        onClose={() => !savingEdit && setEditModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditModalOpen(false)}
              disabled={savingEdit}
            >
              Cancel
            </button>
            <button type="submit" form="edit-ticket-form" className="btn btn-primary" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <AlertBanner type="error" message={editApiError} onClose={() => setEditApiError('')} />
        <form id="edit-ticket-form" onSubmit={handleSaveEdit} className="form-stack">
          <div className="form-group">
            <label htmlFor="edit-subject" className="form-label">
              Subject
            </label>
            <input
              id="edit-subject"
              type="text"
              className={`form-control ${editErrors.subject ? 'has-error' : ''}`}
              value={editForm.subject}
              onChange={(e) => setEditForm((p) => ({ ...p, subject: e.target.value }))}
            />
            {editErrors.subject ? <span className="form-error">{editErrors.subject}</span> : null}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="edit-category" className="form-label">
                Category
              </label>
              <select
                id="edit-category"
                className="form-control"
                value={editForm.category}
                onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="edit-priority" className="form-label">
                Priority
              </label>
              <select
                id="edit-priority"
                className="form-control"
                value={editForm.priority}
                onChange={(e) => setEditForm((p) => ({ ...p, priority: e.target.value }))}
              >
                {TICKET_PRIORITIES.map((prio) => (
                  <option key={prio} value={prio}>
                    {prio}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="edit-description" className="form-label">
              Description
            </label>
            <textarea
              id="edit-description"
              rows={4}
              className={`form-control ${editErrors.description ? 'has-error' : ''}`}
              value={editForm.description}
              onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
            />
            {editErrors.description ? (
              <span className="form-error">{editErrors.description}</span>
            ) : null}
          </div>
        </form>
      </Modal>
    </div>
  );
}
