import { useState } from 'react';
import { TICKET_STATUS } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import { AlertBanner } from '../common/AlertBanner';
import { CheckCircleIcon } from '../common/Icons';
import { Modal } from '../common/Modal';

function StarDisplay({ rating }) {
  if (!rating) return null;
  return (
    <span aria-label={`${rating} out of 5 stars`} style={{ color: '#f59e0b', fontSize: '1.05rem', letterSpacing: '1px' }}>
      {'★'.repeat(rating)}
      <span style={{ color: '#cbd5e1' }}>{'★'.repeat(5 - rating)}</span>
      <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.82rem', marginLeft: '0.4rem', letterSpacing: 'normal' }}>
        ({rating}/5)
      </span>
    </span>
  );
}

function StarInput({ value, onChange, disabled }) {
  return (
    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }} role="radiogroup" aria-label="Star rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          disabled={disabled}
          aria-pressed={value === star}
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          style={{
            border: '1px solid var(--color-border)',
            borderRadius: '6px',
            background: value >= star ? '#fef3c7' : 'var(--color-bg-surface)',
            color: value >= star ? '#d97706' : '#94a3b8',
            fontSize: '1.25rem',
            padding: '0.2rem 0.55rem',
            cursor: disabled ? 'not-allowed' : 'pointer',
            lineHeight: 1.2,
          }}
        >
          ★
        </button>
      ))}
      {value ? (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onChange(0)}
          disabled={disabled}
          style={{ marginLeft: '0.4rem' }}
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}

export function ResolutionPanel({
  resolution,
  ticketStatus,
  isDeleted = false,
  canClose = false,
  canReopen = false,
  onCloseWithRating,
  onRejectResolution,
  onRateTicket,
  onReopenTicket,
}) {
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [submittingClose, setSubmittingClose] = useState(false);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateValue, setRateValue] = useState(5);
  const [rateFeedback, setRateFeedback] = useState('');
  const [submittingRate, setSubmittingRate] = useState(false);

  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState('');
  const [submittingReopen, setSubmittingReopen] = useState(false);

  const [showHistory, setShowHistory] = useState(false);

  const canShowClosedReopen = canReopen && !isDeleted && ticketStatus === TICKET_STATUS.CLOSED;

  if (!resolution && !canShowClosedReopen) return null;

  const isRejected = resolution?.status === 'REJECTED';

  const handleCloseSubmit = async (e) => {
    e.preventDefault();
    setSubmittingClose(true);
    try {
      const ok = await onCloseWithRating?.({
        rating: rating || undefined,
        feedback: feedback.trim() || undefined,
      });
      if (ok !== false) {
        setCloseModalOpen(false);
        setFeedback('');
      }
    } finally {
      setSubmittingClose(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim() || rejectReason.trim().length < 5) {
      setRejectError('Please explain why the resolution did not work (at least 5 characters).');
      return;
    }
    setRejectError('');
    setSubmittingReject(true);
    try {
      const ok = await onRejectResolution?.(rejectReason.trim());
      if (ok !== false) {
        setRejectModalOpen(false);
        setRejectReason('');
      }
    } finally {
      setSubmittingReject(false);
    }
  };

  const handleRateSubmit = async (e) => {
    e.preventDefault();
    if (!rateValue) return;
    setSubmittingRate(true);
    try {
      const ok = await onRateTicket?.({
        rating: rateValue,
        feedback: rateFeedback.trim(),
      });
      if (ok !== false) {
        setRateModalOpen(false);
        setRateFeedback('');
      }
    } finally {
      setSubmittingRate(false);
    }
  };

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (!reopenReason.trim() || reopenReason.trim().length < 5) {
      setReopenError('Please provide a reason for reopening (at least 5 characters).');
      return;
    }
    setReopenError('');
    setSubmittingReopen(true);
    try {
      const ok = await onReopenTicket?.(reopenReason.trim());
      if (ok !== false) {
        setReopenModalOpen(false);
        setReopenReason('');
      }
    } finally {
      setSubmittingReopen(false);
    }
  };

  return (
    <>
      <div
        className="card"
        style={{
          borderColor: isRejected ? '#fcd34d' : 'var(--color-success-border)',
        }}
      >
        <div
          className="card-header"
          style={{
            background: isRejected ? '#fffbeb' : 'var(--color-success-bg)',
            borderColor: isRejected ? '#fcd34d' : 'var(--color-success-border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: isRejected ? '#b45309' : 'var(--color-success)',
            }}
          >
            <CheckCircleIcon size={18} />
            <h3
              className="card-title"
              style={{ color: isRejected ? '#b45309' : 'var(--color-success)' }}
            >
              {isRejected ? 'Previous Resolution Rejected' : 'Official Resolution'}
            </h3>
          </div>
          {resolution?.resolvedAt ? (
            <span
              style={{
                fontSize: '0.8rem',
                color: isRejected ? '#b45309' : 'var(--color-success)',
              }}
            >
              {formatDateTime(resolution.resolvedAt)}
            </span>
          ) : null}
        </div>

        <div className="card-body">
          {isRejected && resolution?.rejectionReason ? (
            <AlertBanner
              type="warning"
              message={`Returned for investigation: "${resolution.rejectionReason}" (${formatDateTime(resolution.rejectedAt)})`}
            />
          ) : null}

          {resolution ? (
            <>
              <p style={{ whiteSpace: 'pre-wrap', marginBottom: '1rem' }}>{resolution.solution}</p>
              <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                Resolved by: <strong>{resolution.resolvedBy?.name || 'Support Employee'}</strong>
              </div>

              {resolution.rating ? (
                <div
                  style={{
                    marginTop: '0.85rem',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--color-bg-subtle)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.84rem' }}>Customer Rating:</strong>
                    <StarDisplay rating={resolution.rating} />
                  </div>
                  {resolution.feedback ? (
                    <div style={{ marginTop: '0.35rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                      “{resolution.feedback}”
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {canClose && !isDeleted && ticketStatus === TICKET_STATUS.RESOLVED ? (
            <div
              style={{
                marginTop: '1rem',
                paddingTop: '1rem',
                borderTop: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                Did this solution fix your issue? Confirm & rate or reject to return it to support.
              </span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {onRejectResolution ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setRejectReason('');
                      setRejectError('');
                      setRejectModalOpen(true);
                    }}
                  >
                    Reject Solution
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => {
                    setRating(5);
                    setFeedback('');
                    setCloseModalOpen(true);
                  }}
                >
                  Confirm & Close Ticket
                </button>
              </div>
            </div>
          ) : null}

          {canShowClosedReopen ? (
            <div
              style={{
                marginTop: '1rem',
                paddingTop: '1rem',
                borderTop: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                Issue came back or still need help?
              </span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {canClose && resolution && !resolution.rating && onRateTicket ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setRateValue(5);
                      setRateFeedback('');
                      setRateModalOpen(true);
                    }}
                  >
                    Rate Resolution
                  </button>
                ) : null}
                {onReopenTicket ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setReopenReason('');
                      setReopenError('');
                      setReopenModalOpen(true);
                    }}
                  >
                    Reopen Ticket
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {resolution?.history?.length > 0 ? (
            <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowHistory((p) => !p)}
              >
                {showHistory
                  ? 'Hide Revision History'
                  : `View Previous Attempts (${resolution.history.length})`}
              </button>
              {showHistory ? (
                <div className="form-stack" style={{ marginTop: '0.75rem', gap: '0.6rem' }}>
                  {resolution.history.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '0.65rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-bg-subtle)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>
                        Attempt #{idx + 1} • {item.resolvedBy?.name || 'Employee'} ({formatDateTime(item.resolvedAt)})
                      </div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{item.solution}</div>
                      {item.rejectionReason ? (
                        <div style={{ marginTop: '0.35rem', color: '#b45309' }}>
                          Rejected: {item.rejectionReason}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Confirm & Close + Star Rating Modal */}
      <Modal
        isOpen={closeModalOpen}
        title="Confirm Resolution & Close Ticket"
        onClose={() => !submittingClose && setCloseModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCloseModalOpen(false)}
              disabled={submittingClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="close-rating-form"
              className="btn btn-success"
              disabled={submittingClose}
            >
              {submittingClose ? 'Closing...' : 'Confirm & Close'}
            </button>
          </>
        }
      >
        <form id="close-rating-form" onSubmit={handleCloseSubmit} className="form-stack">
          <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)' }}>
            Rate your support experience (optional) and confirm closure of this ticket.
          </p>
          <div className="form-group">
            <label className="form-label">Satisfaction Rating</label>
            <StarInput value={rating} onChange={setRating} disabled={submittingClose} />
          </div>
          <div className="form-group">
            <label htmlFor="close-feedback" className="form-label">
              Feedback (Optional)
            </label>
            <textarea
              id="close-feedback"
              rows={3}
              className="form-control"
              placeholder="Share how well the support team resolved your issue..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={submittingClose}
            />
          </div>
        </form>
      </Modal>

      {/* Reject Resolution Modal */}
      <Modal
        isOpen={rejectModalOpen}
        title="Reject Resolution"
        onClose={() => !submittingReject && setRejectModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRejectModalOpen(false)}
              disabled={submittingReject}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reject-resolution-form"
              className="btn btn-danger"
              disabled={submittingReject}
            >
              {submittingReject ? 'Returning...' : 'Reject & Return Ticket'}
            </button>
          </>
        }
      >
        <form id="reject-resolution-form" onSubmit={handleRejectSubmit} className="form-stack">
          <div className="form-group">
            <label htmlFor="reject-reason" className="form-label">
              Why did this solution not resolve your issue?
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              className={`form-control ${rejectError ? 'has-error' : ''}`}
              placeholder="Explain what is still failing so the support engineer can re-investigate..."
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectError) setRejectError('');
              }}
              disabled={submittingReject}
            />
            {rejectError ? <span className="form-error">{rejectError}</span> : null}
          </div>
        </form>
      </Modal>

      {/* Standalone Rating Modal */}
      <Modal
        isOpen={rateModalOpen}
        title="Rate Ticket Resolution"
        onClose={() => !submittingRate && setRateModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRateModalOpen(false)}
              disabled={submittingRate}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="standalone-rate-form"
              className="btn btn-primary"
              disabled={submittingRate || !rateValue}
            >
              {submittingRate ? 'Submitting...' : 'Submit Rating'}
            </button>
          </>
        }
      >
        <form id="standalone-rate-form" onSubmit={handleRateSubmit} className="form-stack">
          <div className="form-group">
            <label className="form-label">Rating</label>
            <StarInput value={rateValue} onChange={setRateValue} disabled={submittingRate} />
          </div>
          <div className="form-group">
            <label htmlFor="rate-feedback" className="form-label">
              Feedback (Optional)
            </label>
            <textarea
              id="rate-feedback"
              rows={3}
              className="form-control"
              placeholder="Any comments about the support quality?"
              value={rateFeedback}
              onChange={(e) => setRateFeedback(e.target.value)}
              disabled={submittingRate}
            />
          </div>
        </form>
      </Modal>

      {/* Reopen Ticket Modal */}
      <Modal
        isOpen={reopenModalOpen}
        title="Reopen Closed Ticket"
        onClose={() => !submittingReopen && setReopenModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setReopenModalOpen(false)}
              disabled={submittingReopen}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reopen-ticket-form"
              className="btn btn-primary"
              disabled={submittingReopen}
            >
              {submittingReopen ? 'Reopening...' : 'Reopen Ticket'}
            </button>
          </>
        }
      >
        <form id="reopen-ticket-form" onSubmit={handleReopenSubmit} className="form-stack">
          <div className="form-group">
            <label htmlFor="reopen-reason" className="form-label">
              Reason for Reopening
            </label>
            <textarea
              id="reopen-reason"
              rows={3}
              className={`form-control ${reopenError ? 'has-error' : ''}`}
              placeholder="Describe why this ticket needs to be reopened..."
              value={reopenReason}
              onChange={(e) => {
                setReopenReason(e.target.value);
                if (reopenError) setReopenError('');
              }}
              disabled={submittingReopen}
            />
            {reopenError ? <span className="form-error">{reopenError}</span> : null}
          </div>
        </form>
      </Modal>
    </>
  );
}
