import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import supportIllustration from '../../assets/support-illustration.jpg';
import { AlertBanner } from '../../components/common/AlertBanner';
import { CheckCircleIcon, ClockIcon, TicketIcon } from '../../components/common/Icons';
import { useToast } from '../../hooks/useToast';
import { authService } from '../../services/authService';
import { PASSWORD_RULE_TEXT, validateForgotPasswordForm } from '../../utils/validators';

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: '',
    newPassword: '',
    confirmNewPassword: '',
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
    const errors = validateForgotPasswordForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setApiError('');
    try {
      await authService.forgotPassword({
        email: form.email.trim(),
        newPassword: form.newPassword,
      });
      showToast('Password updated. Please sign in with your new password.', 'success');
      navigate('/login', { replace: true });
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
        <Link to="/login" className="auth-home-link">
          ← Back to Sign In
        </Link>
      </div>

      <div className="auth-split-container">
        <div className="auth-illustration-col">
          <img
            src={supportIllustration}
            alt="SupportDesk password reset"
            className="auth-illustration-img"
          />
          <div className="auth-illustration-caption">
            <h2 className="auth-illustration-title">Reset Your Account Password</h2>
            <p className="auth-illustration-desc">
              Enter your registered email address and set a new password to get back into your
              SupportDesk account.
            </p>
            <div className="auth-feature-pills">
              <span className="auth-feature-pill">
                <TicketIcon size={14} />
                <span>Quick Reset</span>
              </span>
              <span className="auth-feature-pill">
                <ClockIcon size={14} />
                <span>Instant Login</span>
              </span>
            </div>
          </div>
        </div>

        <div className="auth-card-col">
          <div className="auth-card">
            <h1 className="auth-heading">Forgot your password?</h1>
            <p className="auth-subheading">
              Enter your registered email address and choose a new password.
            </p>

            <AlertBanner type="error" message={apiError} onClose={() => setApiError('')} />

            <form onSubmit={handleSubmit} className="form-stack" noValidate>
              <div className="form-group">
                <label htmlFor="fp-email" className="form-label">
                  Email Address
                </label>
                <input
                  id="fp-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className={`form-control ${fieldErrors.email ? 'has-error' : ''}`}
                  placeholder="name@company.com"
                  value={form.email}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.email ? <span className="form-error">{fieldErrors.email}</span> : null}
              </div>

              <div className="form-group">
                <label htmlFor="fp-new-pw" className="form-label">
                  New Password
                </label>
                <input
                  id="fp-new-pw"
                  name="newPassword"
                  type="password"
                  className={`form-control ${fieldErrors.newPassword ? 'has-error' : ''}`}
                  placeholder="Enter a strong new password"
                  value={form.newPassword}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.newPassword ? (
                  <span className="form-error">{fieldErrors.newPassword}</span>
                ) : null}
                <span className="form-hint">{PASSWORD_RULE_TEXT}</span>
              </div>

              <div className="form-group">
                <label htmlFor="fp-confirm-pw" className="form-label">
                  Confirm New Password
                </label>
                <input
                  id="fp-confirm-pw"
                  name="confirmNewPassword"
                  type="password"
                  className={`form-control ${fieldErrors.confirmNewPassword ? 'has-error' : ''}`}
                  placeholder="Re-enter new password"
                  value={form.confirmNewPassword}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.confirmNewPassword ? (
                  <span className="form-error">{fieldErrors.confirmNewPassword}</span>
                ) : null}
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>

            <div className="auth-footer">
              Remembered your password? <Link to="/login">Sign in</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
