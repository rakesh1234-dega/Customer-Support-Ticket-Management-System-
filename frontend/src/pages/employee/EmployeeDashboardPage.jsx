import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/common/AlertBanner';
import {
  CheckCircleIcon,
  ClipboardCheckIcon,
  ClockIcon,
  TicketIcon,
} from '../../components/common/Icons';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatCard } from '../../components/common/StatCard';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useAuth } from '../../hooks/useAuth';
import { dashboardService } from '../../services/dashboardService';

export function EmployeeDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await dashboardService.getEmployeeDashboard();
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading employee workspace..." />;

  const stats = data?.stats || {};
  const recentTickets = data?.recentTickets || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Support Workspace — {user?.name}</h1>
          <p className="page-subtitle">
            Review assigned customer complaints, update investigation status, and submit resolutions.
          </p>
        </div>
        <div className="header-actions">
          <Link to="/employee/tickets" className="btn btn-primary">
            View Assigned Queue
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      {(stats.overdueCount || 0) > 0 ? (
        <AlertBanner
          type="error"
          message={`${stats.overdueCount} assigned or watched ticket(s) are overdue past their SLA deadline.`}
        />
      ) : null}

      <div className="stats-grid">
        <StatCard
          label="Total Assigned"
          value={stats.total || 0}
          icon={<TicketIcon size={20} />}
          tone="primary"
        />
        <StatCard
          label="New Assignments"
          value={stats.assigned || 0}
          hint="Ready to start"
          icon={<ClockIcon size={20} />}
          tone="purple"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress || 0}
          hint="Active investigations"
          icon={<ClipboardCheckIcon size={20} />}
          tone="warning"
        />
        <StatCard
          label="Completed Tickets"
          value={(stats.resolved || 0) + (stats.closed || 0)}
          hint={`${stats.closed || 0} closed by customer`}
          icon={<CheckCircleIcon size={20} />}
          tone="success"
        />
      </div>

      <div
        style={{
          marginBottom: '0.75rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recently Assigned Tickets</h2>
        <Link to="/employee/tickets" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
          Open full queue →
        </Link>
      </div>

      <TicketTable
        tickets={recentTickets}
        baseDetailPath="/employee/tickets"
        showCustomer
        showAssignee={false}
        emptyTitle="No assigned tickets"
        emptyDescription="Tickets assigned to you by an administrator will appear here."
      />
    </div>
  );
}
