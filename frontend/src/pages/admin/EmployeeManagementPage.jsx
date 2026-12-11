import { useCallback, useEffect, useState } from 'react';
import { UserManagementModals } from '../../components/admin/UserManagementModals';
import { AlertBanner } from '../../components/common/AlertBanner';
import { DataTable } from '../../components/common/DataTable';
import { PlusIcon } from '../../components/common/Icons';
import { Modal } from '../../components/common/Modal';
import { SearchFilterBar } from '../../components/common/SearchFilterBar';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../hooks/useToast';
import { userService } from '../../services/userService';
import { formatDate } from '../../utils/formatters';
import { PASSWORD_RULE_TEXT, validateEmployeeForm } from '../../utils/validators';

export function EmployeeManagementPage() {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('active');
  const debouncedSearch = useDebounce(search, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingUser, setEditingUser] = useState(null);
  const [resettingUser, setResettingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await userService.getEmployees({
        search: debouncedSearch,
        onlyDeleted: viewMode === 'deleted' ? 'true' : undefined,
      });
      setEmployees(data.employees || data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, viewMode]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handleOpenCreateModal = () => {
    setForm({ name: '', email: '', phone: '', password: '' });
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    if (creating) return;
    setModalOpen(false);
    setFieldErrors({});
    setFormError('');
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    const errors = validateEmployeeForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setCreating(true);
    setFormError('');
    try {
      await userService.createEmployee({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      showToast('Support employee account created.', 'success');
      setModalOpen(false);
      setForm({ name: '', email: '', phone: '', password: '' });
      setFieldErrors({});
      await fetchEmployees();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (emp) => {
    try {
      await userService.restoreUser(emp._id);
      showToast(`${emp.name} restored.`, 'success');
      await fetchEmployees();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (emp) => (
        <div>
          <div style={{ fontWeight: 600 }}>{emp.name}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{emp.email}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (emp) => emp.phone || '—',
    },
    {
      key: 'activeTickets',
      header: 'Active Workload',
      render: (emp) => (
        <span className="badge badge-warning">{emp.activeTickets ?? 0} assigned</span>
      ),
    },
    {
      key: 'resolvedTickets',
      header: 'Resolved',
      render: (emp) => emp.resolvedTickets ?? 0,
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (emp) =>
        emp.isDeleted ? (
          <span className="badge badge-danger">Deleted</span>
        ) : (
          <span className={`badge ${emp.isActive !== false ? 'badge-success' : 'badge-neutral'}`}>
            {emp.isActive !== false ? 'Active' : 'Inactive'}
          </span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      render: (emp) => formatDate(emp.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (emp) =>
        emp.isDeleted ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleRestore(emp)}
          >
            Restore
          </button>
        ) : (
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEditingUser(emp)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setResettingUser(emp)}
            >
              Reset PW
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setDeletingUser(emp)}
            >
              Delete
            </button>
          </div>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Management</h1>
          <p className="page-subtitle">
            Create support employees, monitor workloads, edit roles/emails, and manage accounts.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleOpenCreateModal}>
          <PlusIcon size={16} />
          Add Support Employee
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee name or email..."
        hasActiveFilters={Boolean(search || viewMode !== 'active')}
        onReset={() => {
          setSearch('');
          setViewMode('active');
        }}
        filters={[
          {
            name: 'viewMode',
            label: 'View',
            value: viewMode,
            options: [
              { value: 'active', label: 'Active Accounts' },
              { value: 'deleted', label: 'Deleted (Trash)' },
            ],
            onChange: setViewMode,
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={employees}
        loading={loading}
        emptyTitle={viewMode === 'deleted' ? 'No deleted employees' : 'No employees found'}
        emptyDescription={
          viewMode === 'deleted'
            ? 'Soft-deleted employee accounts appear here and can be restored anytime.'
            : 'Add a support employee so tickets can be assigned.'
        }
      />

      <Modal
        isOpen={modalOpen}
        title="Create Support Employee"
        onClose={handleCloseCreateModal}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCloseCreateModal}
              disabled={creating}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-employee-form"
              className="btn btn-primary"
              disabled={creating}
            >
              {creating ? 'Creating...' : 'Create Employee'}
            </button>
          </>
        }
      >
        <AlertBanner type="error" message={formError} onClose={() => setFormError('')} />
        <form id="create-employee-form" onSubmit={handleCreateEmployee} className="form-stack">
          <div className="form-group">
            <label htmlFor="emp-name" className="form-label">
              Full Name
            </label>
            <input
              id="emp-name"
              type="text"
              className={`form-control ${fieldErrors.name ? 'has-error' : ''}`}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
            {fieldErrors.name ? <span className="form-error">{fieldErrors.name}</span> : null}
          </div>

          <div className="form-group">
            <label htmlFor="emp-email" className="form-label">
              Work Email
            </label>
            <input
              id="emp-email"
              type="email"
              className={`form-control ${fieldErrors.email ? 'has-error' : ''}`}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
            {fieldErrors.email ? <span className="form-error">{fieldErrors.email}</span> : null}
          </div>

          <div className="form-group">
            <label htmlFor="emp-phone" className="form-label">
              Phone (Optional)
            </label>
            <input
              id="emp-phone"
              type="tel"
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label htmlFor="emp-password" className="form-label">
              Temporary Password
            </label>
            <input
              id="emp-password"
              type="password"
              className={`form-control ${fieldErrors.password ? 'has-error' : ''}`}
              placeholder="Min 8 strong characters"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            />
            {fieldErrors.password ? (
              <span className="form-error">{fieldErrors.password}</span>
            ) : null}
            <span className="form-hint">{PASSWORD_RULE_TEXT}</span>
          </div>
        </form>
      </Modal>

      <UserManagementModals
        editingUser={editingUser}
        onCloseEdit={() => setEditingUser(null)}
        resettingUser={resettingUser}
        onCloseReset={() => setResettingUser(null)}
        deletingUser={deletingUser}
        onCloseDelete={() => setDeletingUser(null)}
        onSuccess={fetchEmployees}
      />
    </div>
  );
}
