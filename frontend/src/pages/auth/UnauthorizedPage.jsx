import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_HOME_ROUTES } from '../../utils/constants';

export function UnauthorizedPage() {
  const { user, isAuthenticated } = useAuth();
  const homePath = isAuthenticated ? ROLE_HOME_ROUTES[user?.role] || '/' : '/login';

  return (
    <div className="status-page">
      <div className="status-card">
        <div className="status-code" style={{ color: 'var(--color-danger)' }}>
          403
        </div>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Unauthorized Access
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
          You do not have permission to view this page with your current account role.
        </p>
        <Link to={homePath} className="btn btn-primary">
          {isAuthenticated ? 'Return to My Dashboard' : 'Go to Login'}
        </Link>
      </div>
    </div>
  );
}
