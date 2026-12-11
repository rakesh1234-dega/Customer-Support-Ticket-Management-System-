import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import { AttachmentPicker } from '../../components/tickets/AttachmentSection';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import { useToast } from '../../hooks/useToast';
import { ticketService } from '../../services/ticketService';
import { TICKET_PRIORITY } from '../../utils/constants';
import { validateTicketForm } from '../../utils/validators';

const CATEGORY_HINTS = {
  'Technical Support': 'App errors, crashes, or integration bugs',
  'Account Issues': 'Login, password reset, 2FA, or access',
  Billing: 'Invoices, charges, refunds, or plans',
  'Product Issues': 'Damaged product, defects, or delivery',
  'General Enquiry': 'Questions, policies, or feedback',
};

const PRIORITY_CHOICES = [
  { value: TICKET_PRIORITY.LOW, label: 'Low', hint: 'General question', dot: '#6b7280' },
  { value: TICKET_PRIORITY.MEDIUM, label: 'Medium', hint: 'Normal impact', dot: '#2563eb' },
  { value: TICKET_PRIORITY.HIGH, label: 'High', hint: 'Blocking workflow', dot: '#f97316' },
  { value: TICKET_PRIORITY.URGENT, label: 'Urgent', hint: 'Critical outage', dot: '#ef4444' },
];

export function CreateTicketPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { categories, slaHoursByPriority } = useSystemSettings();

  const paramCategory = searchParams.get('category') || '';

  const [form, setForm] = useState({
    subject: '',
    category: paramCategory || categories[0] || '',
    priority: TICKET_PRIORITY.MEDIUM,
    description: '',
    tags: '',
  });
  const [files, setFiles] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (paramCategory && categories.includes(paramCategory)) {
      setForm((prev) => ({ ...prev, category: paramCategory }));
    } else if (categories.length > 0 && !categories.includes(form.category)) {
      setForm((prev) => ({ ...prev, category: categories[0] }));
    }
  }, [paramCategory, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFieldChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateTicketForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setApiError('');
    try {
      const data = await ticketService.createTicket(
        {
          subject: form.subject.trim(),
          category: form.category,
          priority: form.priority,
          description: form.description.trim(),
          tags: form.tags.trim() || undefined,
        },
        files
      );
      const created = data.ticket || data;
      window.dispatchEvent(new Event('stms:tickets-updated'));
      showToast(`Ticket ${created.ticketNumber || ''} raised successfully!`, 'success');
      navigate(`/customer/tickets/${created._id}`);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Raise a Support Ticket</h1>
          <p className="page-subtitle">
            Choose a topic, set urgency, and tell us what happened—we will assign an agent promptly.
          </p>
        </div>
        <Link to="/customer/tickets" className="btn btn-secondary">
          Back to My Tickets
        </Link>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">1. Choose Topic & Submit Details</h2>
          </div>
          <div className="card-body">
            <AlertBanner type="error" message={apiError} onClose={() => setApiError('')} />

            <form onSubmit={handleSubmit} className="form-stack" noValidate>
              <div className="form-group">
                <span className="form-label">What is your issue related to?</span>
                <div className="picker-grid" role="radiogroup" aria-label="Ticket Category">
                  {categories.map((cat) => {
                    const selected = form.category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`picker-card ${selected ? 'selected' : ''}`}
                        onClick={() => handleFieldChange('category', cat)}
                        disabled={submitting}
                        aria-pressed={selected}
                      >
                        <span className="picker-card-title">{cat}</span>
                        <span className="picker-card-desc">
                          {CATEGORY_HINTS[cat] || 'Support category'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.category ? (
                  <span className="form-error">{fieldErrors.category}</span>
                ) : null}
              </div>

              <div className="form-group">
                <span className="form-label">How urgent is this issue?</span>
                <div className="priority-chips" role="radiogroup" aria-label="Ticket Priority">
                  {PRIORITY_CHOICES.map((prio) => {
                    const selected = form.priority === prio.value;
                    const hours = slaHoursByPriority[prio.value];
                    return (
                      <button
                        key={prio.value}
                        type="button"
                        className={`priority-chip ${selected ? 'selected' : ''}`}
                        onClick={() => handleFieldChange('priority', prio.value)}
                        disabled={submitting}
                        aria-pressed={selected}
                      >
                        <span className="priority-chip-head">
                          <span className="status-dot" style={{ background: prio.dot }} />
                          <span>{prio.label}</span>
                        </span>
                        <span className="priority-chip-hint">
                          {prio.hint} {hours ? `• SLA ${hours}h` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.priority ? (
                  <span className="form-error">{fieldErrors.priority}</span>
                ) : null}
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="ticket-subject" className="form-label">
                    Short Summary (Subject)
                  </label>
                  <span className="form-hint">{form.subject.length} / 150</span>
                </div>
                <input
                  id="ticket-subject"
                  name="subject"
                  type="text"
                  maxLength={150}
                  className={`form-control ${fieldErrors.subject ? 'has-error' : ''}`}
                  placeholder="e.g., Unable to download October billing invoice PDF"
                  value={form.subject}
                  onChange={(e) => handleFieldChange('subject', e.target.value)}
                  disabled={submitting}
                />
                {fieldErrors.subject ? (
                  <span className="form-error">{fieldErrors.subject}</span>
                ) : null}
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="ticket-description" className="form-label">
                    Describe What Happened
                  </label>
                  <span className="form-hint">{form.description.length} / 5000</span>
                </div>
                <textarea
                  id="ticket-description"
                  name="description"
                  rows={5}
                  maxLength={5000}
                  className={`form-control ${fieldErrors.description ? 'has-error' : ''}`}
                  placeholder="Include what steps you tried, any error message shown, or order/invoice numbers..."
                  value={form.description}
                  onChange={(e) => handleFieldChange('description', e.target.value)}
                  disabled={submitting}
                />
                {fieldErrors.description ? (
                  <span className="form-error">{fieldErrors.description}</span>
                ) : null}
              </div>

              <div className="form-group">
                <label htmlFor="ticket-tags" className="form-label">
                  Tags (Optional)
                </label>
                <input
                  id="ticket-tags"
                  name="tags"
                  type="text"
                  className="form-control"
                  placeholder="Comma-separated, e.g. billing, urgent-fix, invoice"
                  value={form.tags}
                  onChange={(e) => handleFieldChange('tags', e.target.value)}
                  disabled={submitting}
                />
              </div>

              <AttachmentPicker
                files={files}
                onChange={setFiles}
                disabled={submitting}
                label="Screenshots, Photos, or PDF (Optional)"
              />

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
                </button>
                <Link to="/customer/dashboard" className="btn btn-secondary">
                  Cancel
                </Link>
              </div>
            </form>
          </div>
        </div>

        <div className="form-stack">
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">What Happens Next?</h3>
            </div>
            <div className="card-body">
              <div className="guide-steps">
                <div className="guide-step">
                  <span className="guide-step-num">1</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                      Instant Ticket Tracking ID & SLA Target
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                      Your complaint gets a unique ticket number and an automatic SLA resolution deadline.
                    </p>
                  </div>
                </div>

                <div className="guide-step">
                  <span className="guide-step-num">2</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                      Specialist Assigned & Replies
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                      An administrator assigns a support employee, and you can chat directly in ticket comments.
                    </p>
                  </div>
                </div>

                <div className="guide-step">
                  <span className="guide-step-num">3</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                      Verify Solution, Rate & Close
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                      Once fixed, review the official resolution summary, rate your experience, or reject/reopen if needed.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
