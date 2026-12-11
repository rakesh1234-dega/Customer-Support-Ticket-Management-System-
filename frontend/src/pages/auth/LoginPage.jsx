import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import supportIllustration from '../../assets/support-illustration.jpg';
import { AlertBanner } from '../../components/common/AlertBanner';
import {
  CheckCircleIcon,
  ClockIcon,
  MessageSquareIcon,
  TicketIcon,
} from '../../components/common/Icons';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { ROLE_HOME_ROUTES } from '../../utils/constants';
import { validateLoginForm } from '../../utils/validators';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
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
    const errors = validateLoginForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setApiError('');
    try {
      const loggedInUser = await login({
        email: form.email.trim(),
        password: form.password,
      });
      showToast(`Welcome back, ${loggedInUser.name}!`, 'success');
      const fallbackPath = ROLE_HOME_ROUTES[loggedInUser.role] || '/';
      const savedPath = location.state?.from?.pathname || '';
      const rolePrefix = `/${loggedInUser.role}/`;
      const redirectTo = savedPath.startsWith(rolePrefix) ? savedPath : fallbackPath;
      navigate(redirectTo, { replace: true });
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
            alt="Customer raising a support ticket and collaborating with support team"
            className="auth-illustration-img"
          />
          <div className="auth-illustration-caption">
            <h2 className="auth-illustration-title">Centralized Support, Faster Resolutions</h2>
            <p className="auth-illustration-desc">
              Raise tickets, follow live agent updates, and confirm resolutions in one place.
            </p>
            <div className="auth-feature-pills">
              <span className="auth-feature-pill">
                <TicketIcon size={14} />
                <span>Instant TKT-ID</span>
              </span>
              <span className="auth-feature-pill">
                <MessageSquareIcon size={14} />
                <span>Agent Chat</span>
              </span>
              <span className="auth-feature-pill">
                <ClockIcon size={14} />
                <span>Status Timeline</span>
              </span>
            </div>
          </div>
        </div>

        <div className="auth-card-col">
          <div className="auth-card">
            <h1 className="auth-heading">Sign in to your account</h1>
            <p className="auth-subheading">
              Access your Customer, Support Employee, or Administrator portal.
            </p>

            <AlertBanner type="error" message={apiError} onClose={() => setApiError('')} />

            <form onSubmit={handleSubmit} className="form-stack" noValidate>
              <div className="form-group">
                <label htmlFor="login-email" className="form-label">
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className={`form-control ${fieldErrors.email ? 'has-error' : ''}`}
                  placeholder="name@company.com"
                  value={form.email}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.email ? (
                  <span className="form-error">{fieldErrors.email}</span>
                ) : null}
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="login-password" className="form-label" style={{ marginBottom: 0 }}>
                    Password
                  </label>
                  <Link to="/forgot-password" style={{ fontSize: '0.82rem' }}>
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  className={`form-control ${fieldErrors.password ? 'has-error' : ''}`}
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.password ? (
                  <span className="form-error">{fieldErrors.password}</span>
                ) : null}
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <div className="auth-footer">
              New customer? <Link to="/register">Create a support account</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
