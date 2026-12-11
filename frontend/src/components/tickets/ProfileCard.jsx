import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authService } from '../../services/authService';
import { formatDate } from '../../utils/formatters';
import { PASSWORD_RULE_TEXT, validateChangePasswordForm } from '../../utils/validators';
import { AlertBanner } from '../common/AlertBanner';

export function ProfileCard({ title, subtitle }) {
  const { user, updateCurrentUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pwFieldErrors, setPwFieldErrors] = useState({});
  const [pwError, setPwError] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || name.trim().length < 2 || name.trim().length > 80) {
      setError('Full name must be between 2 and 80 characters.');
      return;
    }
    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 20 || (trimmedPhone.length > 0 && trimmedPhone.length < 7)) {
      setError('Phone number must be between 7 and 20 characters.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const data = await authService.updateProfile({
        name: name.trim(),
        phone: trimmedPhone,
      });
      updateCurrentUser(data.user || data);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    const errors = validateChangePasswordForm(pwForm);
    if (Object.keys(errors).length) {
      setPwFieldErrors(errors);
      return;
    }
    setPwFieldErrors({});
    setPwError('');
    setChangingPw(true);
    try {
      await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      showToast('Password changed successfully.', 'success');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="form-stack">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Personal Information</h2>
            </div>
            <div className="card-body">
              <AlertBanner type="error" message={error} onClose={() => setError('')} />
              <form onSubmit={handleSubmit} className="form-stack">
                <div className="form-group">
                  <label htmlFor="profile-name" className="form-label">
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    className="form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={saving}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profile-email" className="form-label">
                    Email Address
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    className="form-control"
                    value={user?.email || ''}
                    disabled
                  />
                  <span className="form-hint">Contact an administrator if your email must change.</span>
                </div>

                <div className="form-group">
                  <label htmlFor="profile-phone" className="form-label">
                    Phone Number
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    className="form-control"
                    placeholder="Optional contact phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={saving}
                  />
                </div>

                <div>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving Changes...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Change Password</h2>
            </div>
            <div className="card-body">
              <AlertBanner type="error" message={pwError} onClose={() => setPwError('')} />
              <form onSubmit={handlePasswordChange} className="form-stack" noValidate>
                <div className="form-group">
                  <label htmlFor="pw-current" className="form-label">
                    Current Password
                  </label>
                  <input
                    id="pw-current"
                    type="password"
                    className={`form-control ${pwFieldErrors.currentPassword ? 'has-error' : ''}`}
                    value={pwForm.currentPassword}
                    onChange={(e) => {
                      setPwForm((p) => ({ ...p, currentPassword: e.target.value }));
                      setPwFieldErrors((p) => ({ ...p, currentPassword: '' }));
                    }}
                    disabled={changingPw}
                  />
                  {pwFieldErrors.currentPassword ? (
                    <span className="form-error">{pwFieldErrors.currentPassword}</span>
                  ) : null}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="pw-new" className="form-label">
                      New Password
                    </label>
                    <input
                      id="pw-new"
                      type="password"
                      className={`form-control ${pwFieldErrors.newPassword ? 'has-error' : ''}`}
                      value={pwForm.newPassword}
                      onChange={(e) => {
                        setPwForm((p) => ({ ...p, newPassword: e.target.value }));
                        setPwFieldErrors((p) => ({ ...p, newPassword: '' }));
                      }}
                      disabled={changingPw}
                    />
                    {pwFieldErrors.newPassword ? (
                      <span className="form-error">{pwFieldErrors.newPassword}</span>
                    ) : null}
                  </div>

                  <div className="form-group">
                    <label htmlFor="pw-confirm" className="form-label">
                      Confirm New Password
                    </label>
                    <input
                      id="pw-confirm"
                      type="password"
                      className={`form-control ${pwFieldErrors.confirmNewPassword ? 'has-error' : ''}`}
                      value={pwForm.confirmNewPassword}
                      onChange={(e) => {
                        setPwForm((p) => ({ ...p, confirmNewPassword: e.target.value }));
                        setPwFieldErrors((p) => ({ ...p, confirmNewPassword: '' }));
                      }}
                      disabled={changingPw}
                    />
                    {pwFieldErrors.confirmNewPassword ? (
                      <span className="form-error">{pwFieldErrors.confirmNewPassword}</span>
                    ) : null}
                  </div>
                </div>

                <span className="form-hint">{PASSWORD_RULE_TEXT}</span>

                <div>
                  <button type="submit" className="btn btn-secondary" disabled={changingPw}>
                    {changingPw ? 'Updating Password...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Account Summary</h2>
          </div>
          <div className="card-body form-stack">
            <div>
              <div className="meta-item-label">Role</div>
              <div className="meta-item-value" style={{ textTransform: 'capitalize' }}>
                {user?.role || '—'}
              </div>
            </div>
            <div>
              <div className="meta-item-label">Account Status</div>
              <div className="meta-item-value">
                <span className={`badge ${user?.isActive !== false ? 'badge-success' : 'badge-danger'}`}>
                  {user?.isActive !== false ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
            <div>
              <div className="meta-item-label">Member Since</div>
              <div className="meta-item-value">{formatDate(user?.createdAt)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
