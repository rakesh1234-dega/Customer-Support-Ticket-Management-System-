import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_HOME_ROUTES } from '../../utils/constants';

export function NotFoundPage() {
  const { user, isAuthenticated } = useAuth();
  const homePath = isAuthenticated ? ROLE_HOME_ROUTES[user?.role] || '/' : '/login';

  return (
    <div className="status-page">
      <div className="status-card">
        <div className="status-code">404</div>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Page Not Found
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link to={homePath} className="btn btn-primary">
          {isAuthenticated ? 'Back to Dashboard' : 'Go to Login'}
        </Link>
      </div>
    </div>
  );
}
