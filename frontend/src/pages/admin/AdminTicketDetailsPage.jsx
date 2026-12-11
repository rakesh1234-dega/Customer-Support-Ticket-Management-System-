import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ActivityTimeline } from '../../components/tickets/ActivityTimeline';
import { CommentThread } from '../../components/tickets/CommentThread';
import { ResolutionPanel } from '../../components/tickets/ResolutionPanel';
import { TicketMetaSidebar } from '../../components/tickets/TicketMetaSidebar';
import { TicketOverview } from '../../components/tickets/TicketOverview';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import { useTicketDetail } from '../../hooks/useTicketDetail';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { userService } from '../../services/userService';
import { TICKET_PRIORITIES, TICKET_STATUS } from '../../utils/constants';

export function AdminTicketDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { categories } = useSystemSettings();
  const {
    ticket,
    comments,
    activities,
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

  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    async function loadEmployees() {
      try {
        const data = await userService.getEmployees();
        setEmployees(data.employees || data || []);
      } catch {
        // Error surface handled if action attempted
      }
    }
    loadEmployees();
  }, []);

  useEffect(() => {
    if (ticket) {
      setSelectedEmployee(ticket.assignedTo?._id || '');
      setCategory(ticket.category || categories[0] || '');
      setPriority(ticket.priority || 'MEDIUM');
    }
  }, [ticket]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) {
      setError('Please select a support employee.');
      return;
    }
    setAssigning(true);
    setError('');
    try {
      await ticketService.assignTicket(id, selectedEmployee);
      showToast('Ticket assignment updated.', 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleMetaUpdate = async (e) => {
    e.preventDefault();
    setUpdatingMeta(true);
    setError('');
    try {
      await ticketService.updateTicket(id, { category, priority });
      showToast('Ticket category & priority updated.', 'success');
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingMeta(false);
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

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await ticketService.deleteTicket(id);
      showToast('Ticket moved to trash (audit history preserved).', 'info');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      navigate('/admin/tickets');
    } catch (err) {
      setError(err.message);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    setError('');
    try {
      await ticketService.restoreTicket(id);
      showToast('Ticket restored from trash.', 'success');
      window.dispatchEvent(new Event('stms:tickets-updated'));
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setRestoring(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading ticket details..." />;

  const isDeleted = Boolean(ticket?.isDeleted);
  const canAssign =
    ticket &&
    !isDeleted &&
    ticket.status !== TICKET_STATUS.RESOLVED &&
    ticket.status !== TICKET_STATUS.CLOSED;
  const isClosed = ticket?.status === TICKET_STATUS.CLOSED || isDeleted;
  const isSameAssignee =
    Boolean(selectedEmployee) && selectedEmployee === (ticket?.assignedTo?._id || '');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Ticket</h1>
          <p className="page-subtitle">Assign support staff, adjust priority/category, and audit history.</p>
        </div>
        <div className="header-actions">
          {isDeleted ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRestore}
              disabled={restoring}
            >
              {restoring ? 'Restoring...' : 'Restore Ticket'}
            </button>
          ) : (
            <button type="button" className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
              Move to Trash
            </button>
          )}
          <Link to="/admin/tickets" className="btn btn-secondary">
            Back to All Tickets
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      {isDeleted ? (
        <AlertBanner
          type="warning"
          message="This ticket is archived in Trash (soft-deleted). Audit timeline, comments, and resolution are preserved. Restore it to resume edits or assignment."
        />
      ) : null}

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
            <ResolutionPanel
              resolution={resolution}
              ticketStatus={ticket.status}
              isDeleted={isDeleted}
              canReopen
              onReopenTicket={handleReopenTicket}
            />
            <CommentThread
              comments={comments}
              ticketStatus={ticket.status}
              isDeleted={isDeleted}
              onAddComment={addComment}
              onEditComment={editComment}
              onDeleteComment={deleteComment}
              isSubmitting={commentSubmitting}
            />
          </div>

          <div className="form-stack">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Assignment Controls</h3>
              </div>
              <div className="card-body">
                {canAssign ? (
                  <form onSubmit={handleAssign} className="form-stack">
                    <div className="form-group">
                      <label htmlFor="assign-employee" className="form-label">
                        {ticket.assignedTo ? 'Reassign Employee' : 'Assign Support Employee'}
                      </label>
                      <select
                        id="assign-employee"
                        className="form-control"
                        value={selectedEmployee}
                        onChange={(e) => setSelectedEmployee(e.target.value)}
                        disabled={assigning}
                      >
                        <option value="">Select an employee...</option>
                        {employees
                          .filter(
                            (emp) =>
                              emp.isActive !== false || emp._id === ticket.assignedTo?._id
                          )
                          .map((emp) => (
                            <option key={emp._id} value={emp._id} disabled={emp.isActive === false}>
                              {emp.name} ({emp.activeTickets ?? 0} active)
                              {emp.isActive === false ? ' - Inactive' : ''}
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={assigning || !selectedEmployee || isSameAssignee}
                    >
                      {assigning
                        ? 'Saving Assignment...'
                        : ticket.assignedTo
                          ? 'Reassign Ticket'
                          : 'Assign Ticket'}
                    </button>
                  </form>
                ) : (
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                    Resolved and closed tickets cannot be reassigned.
                  </p>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">Category & Priority</h3>
              </div>
              <div className="card-body">
                {isClosed ? (
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                    Closed tickets cannot be modified.
                  </p>
                ) : (
                  <form onSubmit={handleMetaUpdate} className="form-stack">
                    <div className="form-group">
                      <label htmlFor="admin-category" className="form-label">
                        Category
                      </label>
                      <select
                        id="admin-category"
                        className="form-control"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        disabled={updatingMeta}
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="admin-priority" className="form-label">
                        Priority
                      </label>
                      <select
                        id="admin-priority"
                        className="form-control"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        disabled={updatingMeta}
                      >
                        {TICKET_PRIORITIES.map((prio) => (
                          <option key={prio} value={prio}>
                            {prio}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button type="submit" className="btn btn-secondary" disabled={updatingMeta}>
                      {updatingMeta ? 'Updating...' : 'Update Classification'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            <TicketMetaSidebar ticket={ticket} onUpdated={reload} onError={setError} />
            <ActivityTimeline activities={activities} />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={deleteOpen}
        title="Move Ticket to Trash"
        message="This will soft-delete the ticket from active queues while preserving all comments, audit history, and resolution records. You can restore it anytime from Deleted Tickets."
        confirmLabel="Move to Trash"
        confirmVariant="danger"
        isSubmitting={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
