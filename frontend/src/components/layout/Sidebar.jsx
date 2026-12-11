import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { dashboardService } from '../../services/dashboardService';
import { ROLES } from '../../utils/constants';
import {
  BarChartIcon,
  BoardIcon,
  CheckCircleIcon,
  ClipboardCheckIcon,
  DashboardIcon,
  HelpCircleIcon,
  MessageSquareIcon,
  PlusIcon,
  TicketIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from '../common/Icons';

const NAV_BY_ROLE = {
  [ROLES.CUSTOMER]: [
    { to: '/customer/dashboard', label: 'Overview', icon: DashboardIcon },
    { to: '/customer/tickets/new', label: 'Raise a Ticket', icon: PlusIcon },
    { to: '/customer/profile', label: 'My Profile', icon: UserIcon },
    { to: '/customer/tickets', label: 'My Tickets', icon: TicketIcon, end: true },
  ],
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Overview', icon: DashboardIcon },
    { to: '/admin/assign', label: 'Assign Tickets', icon: UserCheckIcon },
    { to: '/admin/employees', label: 'Employees', icon: UsersIcon },
    { to: '/admin/customers', label: 'Customers', icon: UserIcon },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChartIcon },
    { to: '/admin/tickets', label: 'Tickets', icon: TicketIcon },
    { to: '/admin/settings', label: 'Settings & SLA', icon: BoardIcon },
    { to: '/admin/profile', label: 'My Profile', icon: UserIcon },
  ],
  [ROLES.EMPLOYEE]: [
    { to: '/employee/dashboard', label: 'Dashboard', icon: DashboardIcon },
    { to: '/employee/tickets', label: 'Assigned Tickets', icon: TicketIcon },
    { to: '/employee/comments', label: 'Ticket Comments', icon: MessageSquareIcon },
    { to: '/employee/resolutions', label: 'Resolutions', icon: ClipboardCheckIcon },
    { to: '/employee/profile', label: 'Profile', icon: UserIcon },
  ],
};

const ROLE_PORTAL_LABELS = {
  [ROLES.CUSTOMER]: 'Customer Portal',
  [ROLES.ADMIN]: 'Admin Console',
  [ROLES.EMPLOYEE]: 'Support Workspace',
};

export function Sidebar({ role, isOpen, onClose }) {
  const location = useLocation();
  const navItems = NAV_BY_ROLE[role] || [];
  const portalLabel = ROLE_PORTAL_LABELS[role] || 'Portal';
  const [adminStats, setAdminStats] = useState(null);
  const [customerStats, setCustomerStats] = useState(null);
  const [helpDismissed, setHelpDismissed] = useState(false);

  useEffect(() => {
    if (role !== ROLES.ADMIN && role !== ROLES.CUSTOMER) return undefined;
    let active = true;

    const fetchCounts = () => {
      if (role === ROLES.ADMIN) {
        dashboardService
          .getAdminDashboard()
          .then((res) => {
            if (active) setAdminStats(res?.stats || null);
          })
          .catch(() => {});
      } else if (role === ROLES.CUSTOMER) {
        dashboardService
          .getCustomerDashboard()
          .then((res) => {
            if (active) setCustomerStats(res?.stats || null);
          })
          .catch(() => {});
      }
    };

    fetchCounts();
    window.addEventListener('stms:tickets-updated', fetchCounts);
    return () => {
      active = false;
      window.removeEventListener('stms:tickets-updated', fetchCounts);
    };
  }, [role, location.pathname]);

  const searchObj = new URLSearchParams(location.search);
  const statusParam = searchObj.get('status') || '';
  const onlyDeletedParam = searchObj.get('onlyDeleted') === 'true';
  const isAdminTicketsPage = location.pathname === '/admin/tickets';
  const isCustomerTicketsPage = location.pathname === '/customer/tickets';

  const adminTicketSubLinks = [
    {
      label: 'All',
      to: '/admin/tickets',
      dot: 'blue',
      count: adminStats?.totalTickets ?? 0,
      active: isAdminTicketsPage && !statusParam && !onlyDeletedParam,
    },
    {
      label: 'Open',
      to: '/admin/tickets?status=OPEN',
      dot: 'purple',
      count: adminStats?.open ?? 0,
      active: isAdminTicketsPage && statusParam === 'OPEN',
    },
    {
      label: 'In Progress',
      to: '/admin/tickets?status=ASSIGNED,IN_PROGRESS',
      dot: 'orange',
      count: (adminStats?.assigned ?? 0) + (adminStats?.inProgress ?? 0),
      active: isAdminTicketsPage && statusParam === 'ASSIGNED,IN_PROGRESS',
    },
    {
      label: 'Closed',
      to: '/admin/tickets?status=RESOLVED,CLOSED',
      dot: 'green',
      count: (adminStats?.resolved ?? 0) + (adminStats?.closed ?? 0),
      active: isAdminTicketsPage && statusParam === 'RESOLVED,CLOSED',
    },
  ];

  const customerTicketSubLinks = [
    {
      label: 'All',
      to: '/customer/tickets',
      dot: 'blue',
      count: customerStats?.total ?? 0,
      active: isCustomerTicketsPage && !statusParam,
    },
    {
      label: 'Open',
      to: '/customer/tickets?status=OPEN',
      dot: 'purple',
      count: customerStats?.open ?? 0,
      active: isCustomerTicketsPage && statusParam === 'OPEN',
    },
    {
      label: 'In Progress',
      to: '/customer/tickets?status=ASSIGNED,IN_PROGRESS',
      dot: 'orange',
      count: (customerStats?.assigned ?? 0) + (customerStats?.inProgress ?? 0),
      active: isCustomerTicketsPage && statusParam === 'ASSIGNED,IN_PROGRESS',
    },
    {
      label: 'Needs Confirm',
      to: '/customer/tickets?status=RESOLVED',
      dot: 'green',
      count: customerStats?.resolved ?? 0,
      active: isCustomerTicketsPage && statusParam === 'RESOLVED',
    },
    {
      label: 'Closed',
      to: '/customer/tickets?status=CLOSED',
      dot: 'green',
      count: customerStats?.closed ?? 0,
      active: isCustomerTicketsPage && statusParam === 'CLOSED',
    },
  ];

  const showHelpCard = !helpDismissed && (role === ROLES.ADMIN || role === ROLES.CUSTOMER);

  return (
    <>
      <div className={`sidebar-backdrop ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        <div className="sidebar-brand">
          <div className="brand-logo">
            <span className="brand-mark">
              <CheckCircleIcon size={16} />
            </span>
            <span>SupportDesk</span>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <XIcon size={16} />
          </button>
        </div>

        <div className="sidebar-role-pill">{portalLabel}</div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.to}>
                <NavLink
                  to={item.to}
                  end={Boolean(item.end)}
                  onClick={onClose}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </NavLink>

                {role === ROLES.ADMIN && item.to === '/admin/tickets' ? (
                  <div className="sidebar-sublist">
                    {adminTicketSubLinks.map((sub) => (
                      <Link
                        key={sub.label}
                        to={sub.to}
                        onClick={onClose}
                        className={`sidebar-sublink ${sub.active ? 'active' : ''}`}
                      >
                        <span className="sidebar-sublink-left">
                          <span className={`status-dot ${sub.dot}`} />
                          <span>{sub.label}</span>
                        </span>
                        <span className="sidebar-count">{sub.count}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}

                {role === ROLES.CUSTOMER && item.to === '/customer/tickets' ? (
                  <div className="sidebar-sublist">
                    {customerTicketSubLinks.map((sub) => (
                      <Link
                        key={sub.label}
                        to={sub.to}
                        onClick={onClose}
                        className={`sidebar-sublink ${sub.active ? 'active' : ''}`}
                      >
                        <span className="sidebar-sublink-left">
                          <span className={`status-dot ${sub.dot}`} />
                          <span>{sub.label}</span>
                        </span>
                        <span className="sidebar-count">{sub.count}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        {showHelpCard ? (
          <div className="sidebar-help-card">
            <div className="sidebar-help-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <HelpCircleIcon size={15} />
                <span>{role === ROLES.ADMIN ? 'Workload & SLA' : 'Need Quick Help?'}</span>
              </span>
              <button
                type="button"
                onClick={() => setHelpDismissed(true)}
                aria-label="Dismiss card"
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: 'var(--color-text-muted)',
                  padding: 0,
                }}
              >
                <XIcon size={14} />
              </button>
            </div>
            <p className="sidebar-help-desc">
              {role === ROLES.ADMIN
                ? 'Review resolution metrics or quickly triage unassigned customer tickets.'
                : 'Have a billing, account, or technical issue? Raise a ticket in under a minute.'}
            </p>
            <Link
              to={role === ROLES.ADMIN ? '/admin/assign' : '/customer/tickets/new'}
              className="btn-dark"
              onClick={onClose}
            >
              {role === ROLES.ADMIN ? 'Assign Open Tickets' : 'Raise New Ticket'}
            </Link>
          </div>
        ) : (
          <div className="sidebar-footer">Support Ticket Management System</div>
        )}
      </aside>
    </>
  );
}
