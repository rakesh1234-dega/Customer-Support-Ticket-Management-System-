import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import supportIllustration from '../../assets/support-illustration.jpg';
import { AlertBanner } from '../../components/common/AlertBanner';
import {
  CheckCircleIcon,
  ClipboardCheckIcon,
  PlusIcon,
  TicketIcon,
} from '../../components/common/Icons';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { PASSWORD_RULE_TEXT, validateRegisterForm } from '../../utils/validators';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateRegisterForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setApiError('');
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      showToast('Account created successfully!', 'success');
      navigate('/customer/dashboard', { replace: true });
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="brand-logo" style={{ textDecoration: 'none' }}>
          <span className="brand-mark">
            <CheckCircleIcon size={16} />
          </span>
          <span>SupportDesk</span>
        </Link>
        <Link to="/" className="auth-home-link">
          ← Back to Home
        </Link>
      </div>

      <div className="auth-split-container">
        <div className="auth-illustration-col">
          <img
            src={supportIllustration}
            alt="Customer creating a support ticket online"
            className="auth-illustration-img"
          />
          <div className="auth-illustration-caption">
            <h2 className="auth-illustration-title">Raise Your First Support Ticket Today</h2>
            <p className="auth-illustration-desc">
              Create your customer account to submit issues, message assigned agents, and verify
              fixes.
            </p>
            <div className="auth-feature-pills">
              <span className="auth-feature-pill">
                <PlusIcon size={14} />
                <span>Guided Intake</span>
              </span>
              <span className="auth-feature-pill">
                <TicketIcon size={14} />
                <span>Live Tracking</span>
              </span>
              <span className="auth-feature-pill">
                <ClipboardCheckIcon size={14} />
                <span>Verified Closure</span>
              </span>
            </div>
          </div>
        </div>

        <div className="auth-card-col">
          <div className="auth-card">
            <h1 className="auth-heading">Create customer account</h1>
            <p className="auth-subheading">
              Register to submit support tickets, track updates, and communicate with agents.
            </p>

            <AlertBanner type="error" message={apiError} onClose={() => setApiError('')} />

            <form onSubmit={handleSubmit} className="form-stack" noValidate>
              <div className="form-group">
                <label htmlFor="reg-name" className="form-label">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  className={`form-control ${fieldErrors.name ? 'has-error' : ''}`}
                  placeholder="Jane Doe"
                  value={form.name}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.name ? <span className="form-error">{fieldErrors.name}</span> : null}
              </div>

              <div className="form-group">
                <label htmlFor="reg-email" className="form-label">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  className={`form-control ${fieldErrors.email ? 'has-error' : ''}`}
                  placeholder="jane@example.com"
                  value={form.email}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.email ? (
                  <span className="form-error">{fieldErrors.email}</span>
                ) : null}
              </div>

              <div className="form-group">
                <label htmlFor="reg-phone" className="form-label">
                  Phone Number (Optional)
                </label>
                <input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  className={`form-control ${fieldErrors.phone ? 'has-error' : ''}`}
                  placeholder="+1 555 010 2020"
                  value={form.phone}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.phone ? (
                  <span className="form-error">{fieldErrors.phone}</span>
                ) : null}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="reg-password" className="form-label">
                    Password
                  </label>
                  <input
                    id="reg-password"
                    name="password"
                    type="password"
                    className={`form-control ${fieldErrors.password ? 'has-error' : ''}`}
                    placeholder="Min 8 strong chars"
                    value={form.password}
                    onChange={handleChange}
                    disabled={submitting}
                  />
                  {fieldErrors.password ? (
                    <span className="form-error">{fieldErrors.password}</span>
                  ) : null}
                </div>

                <div className="form-group">
                  <label htmlFor="reg-confirm" className="form-label">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    name="confirmPassword"
                    type="password"
                    className={`form-control ${fieldErrors.confirmPassword ? 'has-error' : ''}`}
                    placeholder="Re-enter password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    disabled={submitting}
                  />
                  {fieldErrors.confirmPassword ? (
                    <span className="form-error">{fieldErrors.confirmPassword}</span>
                  ) : null}
                </div>
              </div>
              <span className="form-hint" style={{ marginTop: '-0.5rem' }}>
                {PASSWORD_RULE_TEXT}
              </span>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>

            <div className="auth-footer">
              Already have an account? <Link to="/login">Sign in</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
