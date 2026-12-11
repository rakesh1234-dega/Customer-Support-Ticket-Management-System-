import { useEffect, useState } from 'react';
import { AlertBanner } from '../../components/common/AlertBanner';
import { DataTable } from '../../components/common/DataTable';
import { BarChartIcon, CheckCircleIcon, TicketIcon } from '../../components/common/Icons';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatCard } from '../../components/common/StatCard';
import { dashboardService } from '../../services/dashboardService';

function BreakdownCard({ title, items = [], total = 0 }) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
      </div>
      <div className="card-body form-stack">
        {!items.length ? (
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No data available.</p>
        ) : (
          items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <span style={{ fontWeight: 500 }}>{item.label}</span>
                  <span style={{ color: 'var(--color-text-secondary)' }}>
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ReportsAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await dashboardService.getAdminDashboard();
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

  if (loading) return <LoadingSpinner label="Generating analytics..." />;

  const stats = data?.stats || {};
  const totalTickets = stats.totalTickets || 0;
  const resolvedCount = (stats.resolved || 0) + (stats.closed || 0);
  const resolutionRate = totalTickets > 0 ? Math.round((resolvedCount / totalTickets) * 100) : 0;

  const statusBreakdown = [
    { label: 'OPEN', count: stats.open || 0 },
    { label: 'ASSIGNED', count: stats.assigned || 0 },
    { label: 'IN_PROGRESS', count: stats.inProgress || 0 },
    { label: 'RESOLVED', count: stats.resolved || 0 },
    { label: 'CLOSED', count: stats.closed || 0 },
  ];

  const priorityBreakdown = data?.priorityBreakdown || [];
  const categoryBreakdown = data?.categoryBreakdown || [];
  const workloads = data?.employeeWorkloads || [];

  const perfColumns = [
    { key: 'name', header: 'Employee' },
    { key: 'email', header: 'Email' },
    { key: 'activeTickets', header: 'Active Tickets', render: (r) => r.activeTickets ?? 0 },
    { key: 'resolvedTickets', header: 'Resolved / Closed', render: (r) => r.resolvedTickets ?? 0 },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">
            Resolution rates, ticket distribution by priority/category, and team workload metrics.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="stats-grid">
        <StatCard
          label="Total Volume"
          value={totalTickets}
          icon={<TicketIcon size={20} />}
          tone="primary"
        />
        <StatCard
          label="Resolution Rate"
          value={`${resolutionRate}%`}
          hint={`${resolvedCount} of ${totalTickets} tickets resolved/closed`}
          icon={<CheckCircleIcon size={20} />}
          tone="success"
        />
        <StatCard
          label="Open Backlog"
          value={stats.open || 0}
          icon={<BarChartIcon size={20} />}
          tone="warning"
        />
      </div>

      <div className="split-grid" style={{ marginBottom: '1.5rem' }}>
        <BreakdownCard title="Tickets by Status" items={statusBreakdown} total={totalTickets} />
        <BreakdownCard title="Tickets by Priority" items={priorityBreakdown} total={totalTickets} />
      </div>

      <div className="split-grid">
        <BreakdownCard title="Tickets by Category" items={categoryBreakdown} total={totalTickets} />
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem' }}>
            Employee Resolution Performance
          </h3>
          <DataTable
            columns={perfColumns}
            data={workloads}
            emptyTitle="No employee metrics yet"
            emptyDescription="Performance metrics populate once employees handle tickets."
          />
        </div>
      </div>
    </div>
  );
}
