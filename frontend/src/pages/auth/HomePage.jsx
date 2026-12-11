import { Link } from 'react-router-dom';
import supportIllustration from '../../assets/support-illustration.jpg';
import {
  CheckCircleIcon,
  ClipboardCheckIcon,
  ClockIcon,
  MessageSquareIcon,
  PlusIcon,
  TicketIcon,
  UserCheckIcon,
  UsersIcon,
} from '../../components/common/Icons';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_HOME_ROUTES } from '../../utils/constants';

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'Customer Raises a Ticket (OPEN)',
    desc: 'Select a category, priority, and issue summary to receive an instant TKT-1001 tracking number.',
  },
  {
    step: '2',
    title: 'Admin Triages & Assigns (ASSIGNED)',
    desc: 'Administrators inspect live employee workloads and assign the ticket to an available specialist.',
  },
  {
    step: '3',
    title: 'Agent Investigates & Replies (IN_PROGRESS)',
    desc: 'Support employees update progress and exchange real-time comments directly inside the ticket.',
  },
  {
    step: '4',
    title: 'Official Resolution & Closure (RESOLVED → CLOSED)',
    desc: 'Agent documents the fix, and the customer confirms satisfaction to close the ticket cleanly.',
  },
];

const FAQS = [
  {
    q: 'How are support ticket numbers generated?',
    a: 'Every submitted complaint receives an automatic, unique sequential ID such as TKT-1001 stored securely in MongoDB.',
  },
  {
    q: 'Can customers see tickets created by other customers?',
    a: 'No. Strict role-based authorization ensures customers can only view, comment on, and close their own tickets.',
  },
  {
    q: 'Who assigns tickets to support employees?',
    a: 'Only Administrators can assign or reassign tickets while monitoring active employee workloads.',
  },
  {
    q: 'How do support resolution confirmations work?',
    a: 'Once a support employee submits an official resolution, the customer reviews the details and clicks Confirm & Close.',
  },
];

export function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const dashboardPath = isAuthenticated && user?.role ? ROLE_HOME_ROUTES[user.role] : '/login';

  return (
    <div className="landing-page">
      {/* Floating Pill Navbar */}
      <div className="landing-nav-wrapper">
        <nav className="landing-nav-pill" aria-label="Landing Navigation">
          <Link to="/" className="brand-logo" style={{ textDecoration: 'none' }}>
            <span className="brand-mark">
              <CheckCircleIcon size={16} />
            </span>
            <span>SupportDesk</span>
          </Link>

          <div className="landing-nav-links">
            <a href="#features" className="landing-nav-link">
              Features
            </a>
            <a href="#workflow" className="landing-nav-link">
              Workflow
            </a>
            <a href="#roles" className="landing-nav-link">
              Portals
            </a>
            <a href="#faq" className="landing-nav-link">
              FAQs
            </a>
          </div>

          <div className="landing-nav-actions">
            {isAuthenticated ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm pill-btn">
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm pill-btn">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm pill-btn">
                  Raise a Ticket
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>

      {/* Hero Section */}
      <header className="landing-hero">
        <a href="#workflow" className="hero-badge-pill" style={{ textDecoration: 'none' }}>
          <span className="hero-badge-tag">New</span>
          <span>Centralized Customer Support & Ticket Resolution →</span>
        </a>

        <h1 className="hero-title">
          A ticket system that works like a{' '}
          <span className="hero-highlight">Resolver</span>
        </h1>

        <p className="hero-subtitle">
          Great customer experiences deserve a support platform that organizes complaints, assigns
          the right specialist, tracks every update, and closes issues smoothly.
        </p>

        <div className="hero-cta-group">
          <Link
            to={isAuthenticated ? dashboardPath : '/register'}
            className="btn btn-primary pill-btn"
            style={{ padding: '0.7rem 1.4rem' }}
          >
            <PlusIcon size={17} />
            <span>{isAuthenticated ? 'Go to My Portal' : 'Raise a Ticket'}</span>
          </Link>

          <Link
            to={isAuthenticated ? dashboardPath : '/login'}
            className="btn btn-secondary pill-btn"
            style={{ padding: '0.7rem 1.35rem' }}
          >
            <TicketIcon size={17} />
            <span>{isAuthenticated ? 'View Tickets' : 'Sign In to Portal'}</span>
          </Link>
        </div>

        {/* 3 Classic Tilted Showcase Cards */}
        <div id="features" className="showcase-cards">
          <div className="showcase-card tilt-left">
            <div className="showcase-visual">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  background: '#ffffff',
                  border: '1px solid var(--color-border)',
                  borderRadius: '9999px',
                  padding: '0.45rem 0.85rem',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <TicketIcon size={16} />
                <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>TKT-1001</span>
                <span className="btn btn-primary btn-sm pill-btn" style={{ pointerEvents: 'none' }}>
                  + Raise Ticket
                </span>
              </div>
              <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>
                Pick category & priority in seconds
              </span>
            </div>
            <div>
              <div className="showcase-eyebrow">We make it easy</div>
              <div className="showcase-heading">Click. Describe. Your ticket&apos;s live.</div>
              <p className="showcase-sub">Guided intake with zero friction for customers.</p>
            </div>
          </div>

          <div className="showcase-card">
            <div className="showcase-visual" style={{ gap: '0.45rem' }}>
              <div className="mini-chat-bubble">
                <span>
                  <strong>Jordan:</strong> Invoice export returns 502 error
                </span>
                <span className="badge badge-info">Open</span>
              </div>
              <div className="mini-chat-bubble" style={{ borderColor: 'var(--color-primary-border)' }}>
                <span>
                  <strong>Alex:</strong> Fixed PDF worker &amp; verified!
                </span>
                <span className="badge badge-success">Resolved</span>
              </div>
            </div>
            <div>
              <div className="showcase-eyebrow">We listen to you</div>
              <div className="showcase-heading">Direct customer &amp; specialist thread</div>
              <p className="showcase-sub">Full activity timeline on every status change.</p>
            </div>
          </div>

          <div className="showcase-card tilt-right">
            <div className="showcase-visual">
              <div className="mini-bars" aria-hidden="true">
                <div className="mini-bar" style={{ height: '38%' }} />
                <div className="mini-bar" style={{ height: '58%' }} />
                <div className="mini-bar active" style={{ height: '92%' }} />
                <div className="mini-bar" style={{ height: '68%' }} />
                <div className="mini-bar" style={{ height: '48%' }} />
              </div>
            </div>
            <div>
              <div className="showcase-eyebrow">We give you visibility</div>
              <div className="showcase-heading">Monitor workloads &amp; resolution rate</div>
              <p className="showcase-sub">Real-time KPIs across Open, In Progress &amp; Closed.</p>
            </div>
          </div>
        </div>
      </header>

      {/* Support Illustration + Product Support Workflow */}
      <section id="workflow" className="landing-section">
        <div className="landing-section-card">
          <div className="landing-feature-split">
            <div style={{ textAlign: 'center' }}>
              <img
                src={supportIllustration}
                alt="Customer raising a support ticket and collaborating with an agent"
                className="auth-illustration-img"
                style={{ margin: '0 auto' }}
              />
              <div className="auth-feature-pills">
                <span className="auth-feature-pill">
                  <ClockIcon size={14} />
                  <span>Fast Response Tracking</span>
                </span>
                <span className="auth-feature-pill">
                  <MessageSquareIcon size={14} />
                  <span>Live Ticket Comments</span>
                </span>
                <span className="auth-feature-pill">
                  <ClipboardCheckIcon size={14} />
                  <span>1-to-1 Resolution Sign-off</span>
                </span>
              </div>
            </div>

            <div>
              <div className="showcase-eyebrow" style={{ color: 'var(--color-primary)' }}>
                End-to-End Ticket Lifecycle
              </div>
              <h2 className="landing-section-title" style={{ marginBottom: '0.5rem' }}>
                Built around real support teams
              </h2>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.92rem', marginBottom: '1.35rem' }}>
                Every request follows an auditable 5-stage workflow backed by MongoDB persistence
                and strict role permissions.
              </p>

              <div className="workflow-list">
                {WORKFLOW_STEPS.map((item) => (
                  <div key={item.step} className="workflow-item">
                    <span className="guide-step-num">{item.step}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.title}</div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: '0.15rem' }}>
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Role Portals */}
      <section id="roles" className="landing-section">
        <div className="landing-section-head">
          <h2 className="landing-section-title">Three Dedicated Workspaces</h2>
          <p className="landing-section-desc">
            Role-based authentication directs every user straight to the tools built for their job.
          </p>
        </div>

        <div className="roles-grid">
          <div className="role-showcase-card">
            <div>
              <span className="stat-icon primary" style={{ marginBottom: '0.85rem' }}>
                <TicketIcon size={20} />
              </span>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                Customer Portal
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                Raise tickets in seconds with guided topic cards, track live 5-step progress, reply
                to specialists, and confirm closure.
              </p>
            </div>
            <Link to="/register" className="btn btn-secondary btn-sm pill-btn">
              Register as Customer →
            </Link>
          </div>

          <div className="role-showcase-card">
            <div>
              <span className="stat-icon warning" style={{ marginBottom: '0.85rem' }}>
                <UserCheckIcon size={20} />
              </span>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                Support Employee
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                Focus strictly on assigned tickets, move issues to In Progress, exchange updates,
                and submit verified resolution notes.
              </p>
            </div>
            <Link to="/login" className="btn btn-secondary btn-sm pill-btn">
              Employee Sign In →
            </Link>
          </div>

          <div className="role-showcase-card">
            <div>
              <span className="stat-icon success" style={{ marginBottom: '0.85rem' }}>
                <UsersIcon size={20} />
              </span>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                Administrator Console
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                Triage tickets across Kanban board or table views, balance employee workloads,
                create agents, and view resolution analytics.
              </p>
            </div>
            <Link to="/login" className="btn btn-secondary btn-sm pill-btn">
              Admin Sign In →
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="landing-section">
        <div className="landing-section-head">
          <h2 className="landing-section-title">Quick and Easy Setup</h2>
          <p className="landing-section-desc">
            Frequently asked questions about how SupportDesk handles your support workflow.
          </p>
        </div>

        <div className="faq-grid">
          {FAQS.map((item) => (
            <div key={item.q} className="faq-card">
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                {item.q}
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pre-Footer Call to Action */}
      <section className="landing-section" style={{ paddingTop: '1rem' }}>
        <div className="landing-cta-banner">
          <h2 className="landing-section-title">
            Ready to organize every customer ticket?
          </h2>
          <p className="landing-section-desc" style={{ marginTop: 0, maxWidth: '520px' }}>
            Start by creating a customer account to raise a ticket, or sign in as an administrator
            or support employee.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
            <Link
              to={isAuthenticated ? dashboardPath : '/register'}
              className="btn btn-primary pill-btn"
              style={{ padding: '0.65rem 1.35rem' }}
            >
              <PlusIcon size={16} />
              <span>{isAuthenticated ? 'Open My Portal' : 'Raise a Ticket'}</span>
            </Link>
            <Link
              to={isAuthenticated ? dashboardPath : '/login'}
              className="btn btn-secondary pill-btn"
              style={{ padding: '0.65rem 1.35rem' }}
            >
              <span>{isAuthenticated ? 'View Tickets' : 'Sign In'}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Classic Multi-Column Footer */}
      <footer className="landing-footer">
        <div className="landing-footer-grid">
          <div>
            <Link to="/" className="brand-logo" style={{ textDecoration: 'none' }}>
              <span className="brand-mark">
                <CheckCircleIcon size={16} />
              </span>
              <span>SupportDesk</span>
            </Link>
            <p className="landing-footer-desc">
              Centralized Customer Support Ticket Management System connecting customers, support
              employees, and administrators in one auditable workflow.
            </p>
          </div>

          <div>
            <div className="landing-footer-heading">Product</div>
            <ul className="landing-footer-links">
              <li>
                <a href="#features">Features</a>
              </li>
              <li>
                <a href="#workflow">Ticket Lifecycle</a>
              </li>
              <li>
                <a href="#roles">Role Workspaces</a>
              </li>
              <li>
                <a href="#faq">FAQs</a>
              </li>
            </ul>
          </div>

          <div>
            <div className="landing-footer-heading">Portals</div>
            <ul className="landing-footer-links">
              <li>
                <Link to="/register">Customer Registration</Link>
              </li>
              <li>
                <Link to="/login">Customer Sign In</Link>
              </li>
              <li>
                <Link to="/login">Support Employee Login</Link>
              </li>
              <li>
                <Link to="/login">Administrator Login</Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="landing-footer-heading">Support Categories</div>
            <ul className="landing-footer-links">
              <li>
                <Link to={isAuthenticated ? '/customer/tickets/new?category=Technical%20Support' : '/register'}>
                  Technical Support
                </Link>
              </li>
              <li>
                <Link to={isAuthenticated ? '/customer/tickets/new?category=Account%20Issues' : '/register'}>
                  Account Issues
                </Link>
              </li>
              <li>
                <Link to={isAuthenticated ? '/customer/tickets/new?category=Billing' : '/register'}>
                  Billing &amp; Refunds
                </Link>
              </li>
              <li>
                <Link to={isAuthenticated ? '/customer/tickets/new?category=Product%20Issues' : '/register'}>
                  Product Issues
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="landing-footer-bottom">
          <span>© {new Date().getFullYear()} SupportDesk. Customer Support Ticket Management System.</span>
        </div>
      </footer>
    </div>
  );
}
