import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';
import { getInitials } from '../../utils/formatters';
import { ChevronDownIcon, LogOutIcon, MenuIcon, TicketIcon, UserIcon } from '../common/Icons';
import { NotificationBell } from './NotificationBell';

function getHeaderTitle(pathname, role) {
  if (pathname === '/admin/dashboard') return 'Ticket Stats';
  if (pathname.startsWith('/admin/tickets')) return 'All Support Tickets';
  if (pathname === '/admin/assign') return 'Ticket Assignment';
  if (pathname === '/admin/employees') return 'Employees';
  if (pathname === '/admin/customers') return 'Customers';
  if (pathname === '/admin/reports') return 'Reports & Analytics';
  if (pathname === '/admin/settings') return 'Categories & SLA Settings';
  if (pathname === '/admin/profile') return 'Administrator Profile';
  if (pathname === '/customer/dashboard') return 'My Support Overview';
  if (pathname === '/customer/tickets/new') return 'Raise a Support Ticket';
  if (pathname === '/customer/tickets') return 'My Support Tickets';
  if (pathname.startsWith('/customer/tickets/')) return 'Ticket Details';
  if (pathname === '/customer/profile') return 'My Profile';
  if (role === ROLES.EMPLOYEE) return 'Support Employee Workspace';
  return 'Customer Support Platform';
}

export function Topbar({ onMenuToggle }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  const profilePath =
    user?.role === ROLES.CUSTOMER
      ? '/customer/profile'
      : user?.role === ROLES.EMPLOYEE
        ? '/employee/profile'
        : user?.role === ROLES.ADMIN
          ? '/admin/profile'
          : null;

  const headerTitle = getHeaderTitle(location.pathname, user?.role);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onMenuToggle}
          aria-label="Open navigation menu"
        >
          <MenuIcon size={18} />
        </button>
        <span style={{ color: 'var(--color-text-secondary)', display: 'inline-flex' }}>
          <TicketIcon size={18} />
        </span>
        <span className="topbar-title">{headerTitle}</span>
      </div>

      <div className="topbar-right">
        <NotificationBell />
        <div style={{ position: 'relative' }} ref={menuRef}>
          <button
            type="button"
            className="profile-trigger"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <span className="avatar-circle">{getInitials(user?.name)}</span>
            <span className="profile-meta">
              <span className="profile-name" style={{ display: 'block' }}>
                {user?.name || 'User'}
              </span>
              <span className="profile-role" style={{ display: 'block' }}>
                {user?.role || ''}
              </span>
            </span>
            <ChevronDownIcon size={14} />
          </button>

          {menuOpen ? (
            <div className="profile-menu" role="menu">
              <div className="profile-menu-header">
                <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{user?.name}</div>
                <div className="profile-menu-email">{user?.email}</div>
              </div>
              {profilePath ? (
                <Link
                  to={profilePath}
                  className="profile-menu-item"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  <UserIcon size={16} />
                  <span>My Profile</span>
                </Link>
              ) : null}
              <button
                type="button"
                className="profile-menu-item danger"
                role="menuitem"
                onClick={handleLogout}
              >
                <LogOutIcon size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
