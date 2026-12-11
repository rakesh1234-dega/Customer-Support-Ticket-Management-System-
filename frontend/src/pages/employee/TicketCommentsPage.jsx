import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CommentThread } from '../../components/tickets/CommentThread';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';

export function TicketCommentsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAssignedTickets = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const res = await ticketService.getTickets({ limit: 50 });
      setTickets(res.tickets || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadAssignedTickets();
  }, [loadAssignedTickets]);

  useEffect(() => {
    if (!id && !loadingList && tickets.length > 0) {
      navigate(`/employee/tickets/${tickets[0]._id}/comments`, { replace: true });
    }
  }, [id, loadingList, tickets, navigate]);

  const loadTicketComments = useCallback(async () => {
    if (!id) return;
    setLoadingThread(true);
    setError('');
    try {
      const [detailData, commentData] = await Promise.all([
        ticketService.getTicketById(id),
        ticketService.getComments(id),
      ]);
      setSelectedTicket(detailData.ticket || detailData);
      setComments(commentData.comments || commentData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingThread(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicketComments();
  }, [loadTicketComments]);

  const handleAddComment = async (payload, files = []) => {
    setSubmitting(true);
    try {
      await ticketService.addComment(id, payload, files);
      showToast(payload?.isInternal ? 'Internal team note posted.' : 'Comment posted.', 'success');
      await loadTicketComments();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditComment = async (commentId, message) => {
    try {
      await ticketService.editComment(id, commentId, message);
      showToast('Comment updated.', 'success');
      await loadTicketComments();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await ticketService.deleteComment(id, commentId);
      showToast('Comment removed.', 'info');
      await loadTicketComments();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  if (loadingList) return <LoadingSpinner label="Loading assigned conversations..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ticket Comments</h1>
          <p className="page-subtitle">
            Communicate directly with customers on tickets assigned to you.
          </p>
        </div>
        {selectedTicket ? (
          <Link to={`/employee/tickets/${selectedTicket._id}`} className="btn btn-secondary">
            View Full Ticket
          </Link>
        ) : null}
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {!tickets.length ? (
        <div className="card">
          <EmptyState
            title="No assigned tickets"
            description="Once an administrator assigns tickets to you, their conversation threads will appear here."
          />
        </div>
      ) : (
        <div className="two-col-grid">
          <div>
            {loadingThread ? (
              <div className="card">
                <LoadingSpinner label="Loading conversation..." />
              </div>
            ) : selectedTicket ? (
              <div className="form-stack">
                <div className="card">
                  <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <span className="ticket-number-link">{selectedTicket.ticketNumber}</span>
                      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.2rem' }}>
                        {selectedTicket.subject}
                      </h2>
                      <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                        Customer: {selectedTicket.createdBy?.name}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <StatusBadge status={selectedTicket.status} />
                      <PriorityBadge priority={selectedTicket.priority} />
                    </div>
                  </div>
                </div>

                <CommentThread
                  comments={comments}
                  ticketStatus={selectedTicket.status}
                  onAddComment={handleAddComment}
                  onEditComment={handleEditComment}
                  onDeleteComment={handleDeleteComment}
                  isSubmitting={submitting}
                />
              </div>
            ) : null}
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Assigned Tickets ({tickets.length})</h3>
            </div>
            <div className="card-body form-stack" style={{ gap: '0.5rem' }}>
              {tickets.map((t) => {
                const isSelected = t._id === id;
                return (
                  <Link
                    key={t._id}
                    to={`/employee/tickets/${t._id}/comments`}
                    style={{
                      display: 'block',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: `1px solid ${isSelected ? 'var(--color-primary)' : 'var(--color-border)'}`,
                      background: isSelected ? 'var(--color-primary-soft)' : 'transparent',
                      color: 'inherit',
                      textDecoration: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span className="ticket-number-link" style={{ fontSize: '0.8rem' }}>
                        {t.ticketNumber}
                      </span>
                      <StatusBadge status={t.status} />
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{t.subject}</div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
