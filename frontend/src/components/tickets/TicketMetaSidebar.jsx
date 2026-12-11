import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { ROLES, TICKET_STATUS } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import { SlaBadge } from './SlaBadge';

function toLocalDateTimeInput(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TicketMetaSidebar({ ticket, onUpdated, onError }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tagInput, setTagInput] = useState('');
  const [savingTags, setSavingTags] = useState(false);

  const [slaInput, setSlaInput] = useState('');
  const [savingSla, setSavingSla] = useState(false);

  const isDeleted = Boolean(ticket?.isDeleted);
  const isClosed = ticket?.status === TICKET_STATUS.CLOSED;

  useEffect(() => {
    setSlaInput(toLocalDateTimeInput(ticket?.slaDueAt));
  }, [ticket?.slaDueAt]);

  if (!ticket) return null;

  const canEditTags =
    !isDeleted &&
    (user?.role === ROLES.ADMIN ||
      (user?.role === ROLES.EMPLOYEE && !isClosed) ||
      (user?.role === ROLES.CUSTOMER && ticket.status === TICKET_STATUS.OPEN));

  const canEditSla = user?.role === ROLES.ADMIN && !isDeleted && !isClosed;

  const handleAddTag = async (e) => {
    e.preventDefault();
    const cleaned = tagInput
      .trim()
      .replace(/^#+/, '')
      .toLowerCase()
      .replace(/\s+/g, '-');
    if (!cleaned) return;
    const nextTags = [...new Set([...(ticket.tags || []), cleaned])];
    setSavingTags(true);
    try {
      await ticketService.updateTags(ticket._id, nextTags);
      setTagInput('');
      showToast('Tag added.', 'success');
      await onUpdated?.();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSavingTags(false);
    }
  };

  const handleRemoveTag = async (tagToRemove) => {
    const nextTags = (ticket.tags || []).filter((t) => t !== tagToRemove);
    setSavingTags(true);
    try {
      await ticketService.updateTags(ticket._id, nextTags);
      showToast('Tag removed.', 'info');
      await onUpdated?.();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSavingTags(false);
    }
  };

  const handleSaveSla = async (e) => {
    e.preventDefault();
    if (!slaInput) return;
    setSavingSla(true);
    try {
      await ticketService.updateSla(ticket._id, {
        slaDueAt: new Date(slaInput).toISOString(),
      });
      showToast('SLA due date updated.', 'success');
      await onUpdated?.();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSavingSla(false);
    }
  };

  const handleResetSla = async () => {
    setSavingSla(true);
    try {
      await ticketService.updateSla(ticket._id, { resetToAuto: true });
      showToast('SLA reset to priority rule.', 'info');
      await onUpdated?.();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSavingSla(false);
    }
  };

  return (
    <div className="form-stack">
      {/* SLA Due Date Card */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">SLA & Deadline</h3>
          <SlaBadge ticket={ticket} />
        </div>
        <div className="card-body form-stack">
          <div>
            <div className="meta-item-label">Target Resolution Due</div>
            <div className="meta-item-value">
              {ticket.slaDueAt ? formatDateTime(ticket.slaDueAt) : 'Not set'}
              {ticket.slaOverridden ? (
                <span className="badge badge-neutral" style={{ marginLeft: '0.5rem' }}>
                  Manual Override
                </span>
              ) : null}
            </div>
          </div>

          {canEditSla ? (
            <form onSubmit={handleSaveSla} className="form-stack" style={{ gap: '0.5rem' }}>
              <label htmlFor="sla-due-input" className="form-label" style={{ marginBottom: 0 }}>
                Adjust SLA Deadline
              </label>
              <input
                id="sla-due-input"
                type="datetime-local"
                className="form-control"
                value={slaInput}
                onChange={(e) => setSlaInput(e.target.value)}
                disabled={savingSla}
              />
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-secondary btn-sm" disabled={savingSla || !slaInput}>
                  {savingSla ? 'Saving...' : 'Set Due Date'}
                </button>
                {ticket.slaOverridden ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleResetSla}
                    disabled={savingSla}
                  >
                    Reset to Priority Rule
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}
        </div>
      </div>

      {/* Tags Card */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Tags ({ticket.tags?.length || 0})</h3>
        </div>
        <div className="card-body form-stack">
          {ticket.tags?.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {ticket.tags.map((tag) => (
                <span
                  key={tag}
                  className="badge badge-info"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textTransform: 'none' }}
                >
                  <span>#{tag}</span>
                  {canEditTags ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      disabled={savingTags}
                      aria-label={`Remove tag ${tag}`}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        padding: 0,
                        fontWeight: 700,
                        color: 'inherit',
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
              No tags added yet.
            </span>
          )}

          {canEditTags ? (
            <form onSubmit={handleAddTag} style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. billing, urgent-fix"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                disabled={savingTags}
              />
              <button
                type="submit"
                className="btn btn-secondary btn-sm"
                disabled={savingTags || !tagInput.trim()}
              >
                Add
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}
