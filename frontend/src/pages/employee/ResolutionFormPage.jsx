import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { DataTable } from '../../components/common/DataTable';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TicketOverview } from '../../components/tickets/TicketOverview';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { TICKET_STATUS } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';
import { validateResolutionForm } from '../../utils/validators';

export function ResolutionFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [ticket, setTicket] = useState(null);
  const [resolution, setResolution] = useState(null);
  const [ticketsList, setTicketsList] = useState([]);
  const [solution, setSolution] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (id) {
        const detail = await ticketService.getTicketById(id);
        setTicket(detail.ticket || detail);
        setResolution(detail.resolution || null);
      } else {
        const res = await ticketService.getTickets({ limit: 50 });
        setTicketsList(res.tickets || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const validationErr = validateResolutionForm(solution);
    if (validationErr) {
      setFieldError(validationErr);
      return;
    }
    setFieldError('');
    setConfirmOpen(true);
  };

  const handleConfirmResolve = async () => {
    setSubmitting(true);
    setError('');
    try {
      await ticketService.resolveTicket(id, solution.trim());
      showToast('Ticket marked as RESOLVED.', 'success');
      setConfirmOpen(false);
      navigate(`/employee/tickets/${id}`);
    } catch (err) {
      setError(err.message);
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading resolution workspace..." />;

  if (!id) {
    const activePending = ticketsList.filter(
      (t) => t.status === TICKET_STATUS.ASSIGNED || t.status === TICKET_STATUS.IN_PROGRESS
    );
    const completed = ticketsList.filter(
      (t) => t.status === TICKET_STATUS.RESOLVED || t.status === TICKET_STATUS.CLOSED
    );

    const columns = [
      {
        key: 'ticketNumber',
        header: 'Ticket #',
        render: (t) => (
          <Link to={`/employee/tickets/${t._id}`} className="ticket-number-link">
            {t.ticketNumber}
          </Link>
        ),
      },
      { key: 'subject', header: 'Subject' },
      {
        key: 'status',
        header: 'Status',
        render: (t) => <StatusBadge status={t.status} />,
      },
      {
        key: 'updatedAt',
        header: 'Updated',
        render: (t) => formatDate(t.updatedAt),
      },
      {
        key: 'actions',
        header: 'Action',
        render: (t) =>
          t.status === TICKET_STATUS.ASSIGNED || t.status === TICKET_STATUS.IN_PROGRESS ? (
            <Link to={`/employee/tickets/${t._id}/resolve`} className="btn btn-primary btn-sm">
              Submit Resolution
            </Link>
          ) : (
            <Link to={`/employee/tickets/${t._id}`} className="btn btn-secondary btn-sm">
              View Resolution
            </Link>
          ),
      },
    ];

    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Resolutions & Completed Tickets</h1>
            <p className="page-subtitle">
              Submit final solutions for open investigations or review completed tickets.
            </p>
          </div>
        </div>

        <AlertBanner type="error" message={error} onClose={() => setError('')} />

        <h2 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '0.75rem' }}>
          Ready for Resolution ({activePending.length})
        </h2>
        <div style={{ marginBottom: '2rem' }}>
          <DataTable
            columns={columns}
            data={activePending}
            emptyTitle="No pending tickets to resolve"
            emptyDescription="Assigned and in-progress tickets waiting for a resolution will appear here."
          />
        </div>

        <h2 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '0.75rem' }}>
          Completed Tickets ({completed.length})
        </h2>
        <DataTable
          columns={columns}
          data={completed}
          emptyTitle="No completed tickets yet"
          emptyDescription="Tickets you have resolved or that customers closed will appear here."
        />
      </div>
    );
  }

  const alreadyResolved =
    ticket?.status === TICKET_STATUS.RESOLVED || ticket?.status === TICKET_STATUS.CLOSED;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Submit Ticket Resolution</h1>
          <p className="page-subtitle">
            Document the root cause and steps taken so the customer can verify and close the ticket.
          </p>
        </div>
        <Link to={`/employee/tickets/${id}`} className="btn btn-secondary">
          Back to Ticket Details
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {ticket ? (
        <div className="form-stack">
          <TicketOverview ticket={ticket} />

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Resolution Summary</h3>
            </div>
            <div className="card-body">
              {resolution?.status === 'REJECTED' && resolution?.rejectionReason ? (
                <AlertBanner
                  type="warning"
                  message={`Previous resolution rejected by customer: "${resolution.rejectionReason}"`}
                />
              ) : null}
              {alreadyResolved ? (
                <AlertBanner
                  type="info"
                  message="This ticket has already been resolved. View the ticket details page for the recorded resolution."
                />
              ) : (
                <form onSubmit={handleFormSubmit} className="form-stack">
                  <div className="form-group">
                    <label htmlFor="solution-text" className="form-label">
                      Resolution Details
                    </label>
                    <textarea
                      id="solution-text"
                      rows={6}
                      className={`form-control ${fieldError ? 'has-error' : ''}`}
                      placeholder="Explain clearly how the customer's issue was resolved..."
                      value={solution}
                      onChange={(e) => {
                        setSolution(e.target.value);
                        if (fieldError) setFieldError('');
                      }}
                      disabled={submitting}
                    />
                    {fieldError ? <span className="form-error">{fieldError}</span> : null}
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button type="submit" className="btn btn-success" disabled={submitting}>
                      Mark Ticket as Resolved
                    </button>
                    <Link to={`/employee/tickets/${id}`} className="btn btn-secondary">
                      Cancel
                    </Link>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Submit Final Resolution"
        message="Are you ready to mark this ticket as RESOLVED and send this solution to the customer?"
        confirmLabel="Submit Resolution"
        confirmVariant="success"
        isSubmitting={submitting}
        onConfirm={handleConfirmResolve}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
