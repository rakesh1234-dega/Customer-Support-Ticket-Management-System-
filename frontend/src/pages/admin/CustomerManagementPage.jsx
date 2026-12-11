import { useCallback, useEffect, useState } from 'react';
import { UserManagementModals } from '../../components/admin/UserManagementModals';
import { AlertBanner } from '../../components/common/AlertBanner';
import { DataTable } from '../../components/common/DataTable';
import { SearchFilterBar } from '../../components/common/SearchFilterBar';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../hooks/useToast';
import { userService } from '../../services/userService';
import { ROLES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function CustomerManagementPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState(ROLES.CUSTOMER);
  const [viewMode, setViewMode] = useState('active');
  const [page, setPage] = useState(1);

  const [editingUser, setEditingUser] = useState(null);
  const [resettingUser, setResettingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);

  const debouncedSearch = useDebounce(search, 300);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await userService.getUsers({
        role: roleFilter || undefined,
        search: debouncedSearch,
        onlyDeleted: viewMode === 'deleted' ? 'true' : undefined,
        page,
        limit: 10,
      });
      setCustomers(data.users || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, viewMode, page]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleRestore = async (user) => {
    try {
      await userService.restoreUser(user._id);
      showToast(`${user.name} restored.`, 'success');
      await fetchCustomers();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'User',
      render: (cust) => (
        <div>
          <div style={{ fontWeight: 600 }}>{cust.name}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{cust.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (cust) => (
        <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
          {cust.role}
        </span>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (cust) => cust.phone || '—',
    },
    {
      key: 'ticketCount',
      header: 'Tickets Submitted',
      render: (cust) => cust.ticketCount ?? 0,
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (cust) =>
        cust.isDeleted ? (
          <span className="badge badge-danger">Deleted</span>
        ) : (
          <span className={`badge ${cust.isActive !== false ? 'badge-success' : 'badge-neutral'}`}>
            {cust.isActive !== false ? 'Active' : 'Inactive'}
          </span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Registered',
      render: (cust) => formatDate(cust.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (cust) =>
        cust.isDeleted ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleRestore(cust)}
          >
            Restore
          </button>
        ) : (
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEditingUser(cust)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setResettingUser(cust)}
            >
              Reset PW
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setDeletingUser(cust)}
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
          <h1 className="page-title">Customer & User Management</h1>
          <p className="page-subtitle">
            Manage registered users, edit roles or emails, reset passwords, and restore deleted accounts.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search user name or email..."
        hasActiveFilters={Boolean(search || roleFilter !== ROLES.CUSTOMER || viewMode !== 'active')}
        onReset={() => {
          setSearch('');
          setRoleFilter(ROLES.CUSTOMER);
          setViewMode('active');
          setPage(1);
        }}
        filters={[
          {
            name: 'role',
            label: 'Role',
            value: roleFilter,
            options: [
              { value: ROLES.CUSTOMER, label: 'Customers' },
              { value: ROLES.EMPLOYEE, label: 'Employees' },
              { value: ROLES.ADMIN, label: 'Admins' },
            ],
            onChange: (val) => {
              setRoleFilter(val);
              setPage(1);
            },
          },
          {
            name: 'viewMode',
            label: 'View',
            value: viewMode,
            options: [
              { value: 'active', label: 'Active Accounts' },
              { value: 'deleted', label: 'Deleted (Trash)' },
            ],
            onChange: (val) => {
              setViewMode(val);
              setPage(1);
            },
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={customers}
        loading={loading}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle={viewMode === 'deleted' ? 'No deleted users' : 'No users found'}
        emptyDescription={
          viewMode === 'deleted'
            ? 'Soft-deleted accounts appear here and can be restored anytime.'
            : 'Registered user accounts will appear here.'
        }
      />

      <UserManagementModals
        editingUser={editingUser}
        onCloseEdit={() => setEditingUser(null)}
        resettingUser={resettingUser}
        onCloseReset={() => setResettingUser(null)}
        deletingUser={deletingUser}
        onCloseDelete={() => setDeletingUser(null)}
        onSuccess={fetchCustomers}
      />
    </div>
  );
}
