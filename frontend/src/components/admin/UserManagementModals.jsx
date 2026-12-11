import { useEffect, useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { userService } from '../../services/userService';
import { ROLES } from '../../utils/constants';
import { PASSWORD_RULE_TEXT, validateStrongPassword, validateUserEditForm } from '../../utils/validators';
import { AlertBanner } from '../common/AlertBanner';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

export function UserManagementModals({
  editingUser,
  onCloseEdit,
  resettingUser,
  onCloseReset,
  deletingUser,
  onCloseDelete,
  onSuccess,
}) {
  const { showToast } = useToast();

  // Edit User state
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: ROLES.CUSTOMER,
    isActive: true,
  });
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset Password state
  const [newPassword, setNewPassword] = useState('');
  const [pwFieldError, setPwFieldError] = useState('');
  const [resetError, setResetError] = useState('');
  const [resettingPw, setResettingPw] = useState(false);

  // Soft-Delete state
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (editingUser) {
      setEditForm({
        name: editingUser.name || '',
        email: editingUser.email || '',
        phone: editingUser.phone || '',
        role: editingUser.role || ROLES.CUSTOMER,
        isActive: editingUser.isActive !== false,
      });
      setEditFieldErrors({});
      setEditError('');
    }
  }, [editingUser]);

  useEffect(() => {
    if (resettingUser) {
      setNewPassword('');
      setPwFieldError('');
      setResetError('');
    }
  }, [resettingUser]);

  useEffect(() => {
    if (deletingUser) {
      setDeleteError('');
    }
  }, [deletingUser]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const errors = validateUserEditForm(editForm);
    if (Object.keys(errors).length) {
      setEditFieldErrors(errors);
      return;
    }

    setSavingEdit(true);
    setEditError('');
    try {
      await userService.updateUser(editingUser._id, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        role: editForm.role,
        isActive: editForm.isActive,
      });
      showToast('User account updated.', 'success');
      onCloseEdit();
      await onSuccess();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const pwErr = validateStrongPassword(newPassword, 'New password');
    if (pwErr) {
      setPwFieldError(pwErr);
      return;
    }

    setResettingPw(true);
    setResetError('');
    try {
      await userService.resetUserPassword(resettingUser._id, newPassword);
      showToast(`Password reset for ${resettingUser.name}.`, 'success');
      onCloseReset();
      await onSuccess();
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResettingPw(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await userService.deleteUser(deletingUser._id);
      showToast(`${deletingUser.name} moved to Deleted Users.`, 'info');
      onCloseDelete();
      await onSuccess();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={Boolean(editingUser)}
        title={`Edit User — ${editingUser?.name || ''}`}
        onClose={() => !savingEdit && onCloseEdit()}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCloseEdit}
              disabled={savingEdit}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-edit-user-form"
              className="btn btn-primary"
              disabled={savingEdit}
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <AlertBanner type="error" message={editError} onClose={() => setEditError('')} />
        <form id="admin-edit-user-form" onSubmit={handleSaveEdit} className="form-stack">
          <div className="form-group">
            <label htmlFor="edit-user-name" className="form-label">
              Full Name
            </label>
            <input
              id="edit-user-name"
              type="text"
              className={`form-control ${editFieldErrors.name ? 'has-error' : ''}`}
              value={editForm.name}
              onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
              disabled={savingEdit}
            />
            {editFieldErrors.name ? <span className="form-error">{editFieldErrors.name}</span> : null}
          </div>

          <div className="form-group">
            <label htmlFor="edit-user-email" className="form-label">
              Email Address
            </label>
            <input
              id="edit-user-email"
              type="email"
              className={`form-control ${editFieldErrors.email ? 'has-error' : ''}`}
              value={editForm.email}
              onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
              disabled={savingEdit}
            />
            {editFieldErrors.email ? (
              <span className="form-error">{editFieldErrors.email}</span>
            ) : null}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="edit-user-phone" className="form-label">
                Phone
              </label>
              <input
                id="edit-user-phone"
                type="tel"
                className={`form-control ${editFieldErrors.phone ? 'has-error' : ''}`}
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                disabled={savingEdit}
              />
              {editFieldErrors.phone ? (
                <span className="form-error">{editFieldErrors.phone}</span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="edit-user-role" className="form-label">
                Role
              </label>
              <select
                id="edit-user-role"
                className="form-control"
                value={editForm.role}
                onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                disabled={savingEdit}
              >
                <option value={ROLES.CUSTOMER}>Customer</option>
                <option value={ROLES.EMPLOYEE}>Employee</option>
                <option value={ROLES.ADMIN}>Admin</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="edit-user-status" className="form-label">
              Account Status
            </label>
            <select
              id="edit-user-status"
              className="form-control"
              value={editForm.isActive ? 'active' : 'inactive'}
              onChange={(e) => setEditForm((p) => ({ ...p, isActive: e.target.value === 'active' }))}
              disabled={savingEdit}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(resettingUser)}
        title={`Reset Password — ${resettingUser?.name || ''}`}
        onClose={() => !resettingPw && onCloseReset()}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCloseReset}
              disabled={resettingPw}
            >
              Close
            </button>
            <button
              type="submit"
              form="admin-reset-pw-form"
              className="btn btn-primary"
              disabled={resettingPw}
            >
              {resettingPw ? 'Resetting...' : 'Set New Password'}
            </button>
          </>
        }
      >
        <AlertBanner type="error" message={resetError} onClose={() => setResetError('')} />

        <form id="admin-reset-pw-form" onSubmit={handleResetPassword} className="form-stack">
          <div className="form-group">
            <label htmlFor="admin-reset-password" className="form-label">
              New Password
            </label>
            <input
              id="admin-reset-password"
              type="password"
              className={`form-control ${pwFieldError ? 'has-error' : ''}`}
              placeholder="Enter strong new password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setPwFieldError('');
              }}
              disabled={resettingPw}
            />
            {pwFieldError ? <span className="form-error">{pwFieldError}</span> : null}
            <span className="form-hint">{PASSWORD_RULE_TEXT}</span>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingUser)}
        title="Soft-Delete User Account"
        message={
          deleteError
            ? deleteError
            : `Are you sure you want to delete ${deletingUser?.name || 'this user'}? The account will be deactivated and hidden from active lists, while historical tickets and audit logs stay preserved.`
        }
        confirmLabel="Move to Trash"
        confirmVariant="danger"
        isSubmitting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={onCloseDelete}
      />
    </>
  );
}
