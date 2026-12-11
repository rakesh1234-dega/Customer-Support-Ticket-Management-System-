import { useEffect, useState } from 'react';
import { AlertBanner } from '../../components/common/AlertBanner';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useToast } from '../../hooks/useToast';
import { settingsService } from '../../services/settingsService';
import { PRIORITY_META, TICKET_PRIORITIES } from '../../utils/constants';

export function AdminSettingsPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState('');
  const [slaHours, setSlaHours] = useState({ LOW: 72, MEDIUM: 48, HIGH: 24, URGENT: 4 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await settingsService.getSettings();
        if (data?.settings) {
          setCategories(data.settings.categories || []);
          setSlaHours(data.settings.slaHoursByPriority || { LOW: 72, MEDIUM: 48, HIGH: 24, URGENT: 4 });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleAddCategory = (e) => {
    e.preventDefault();
    const cleaned = newCategory.trim();
    if (cleaned.length < 2 || cleaned.length > 60) {
      setError('Category name must be between 2 and 60 characters.');
      return;
    }
    if (categories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setError('This category already exists.');
      return;
    }
    setError('');
    setCategories((prev) => [...prev, cleaned]);
    setNewCategory('');
  };

  const handleRemoveCategory = (cat) => {
    if (categories.length <= 1) {
      setError('At least one category must remain.');
      return;
    }
    setError('');
    setCategories((prev) => prev.filter((item) => item !== cat));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await settingsService.updateSettings({
        categories,
        slaHoursByPriority: slaHours,
      });
      if (data?.settings) {
        setCategories(data.settings.categories);
        setSlaHours(data.settings.slaHoursByPriority);
      }
      window.dispatchEvent(new Event('stms:settings-updated'));
      showToast('Categories & SLA rules saved.', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading system settings..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories & SLA Settings</h1>
          <p className="page-subtitle">
            Configure ticket categories and automatic SLA deadline hours per priority.
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Ticket Categories ({categories.length})</h2>
          </div>
          <div className="card-body form-stack">
            <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Add new category (e.g. Security, Integrations)"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                disabled={saving}
              />
              <button type="submit" className="btn btn-secondary" disabled={saving || !newCategory.trim()}>
                Add
              </button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="badge badge-info"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.35rem 0.65rem',
                    textTransform: 'none',
                    fontSize: '0.85rem',
                  }}
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${cat}`}
                    onClick={() => handleRemoveCategory(cat)}
                    disabled={saving}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontWeight: 700,
                      color: 'inherit',
                      padding: 0,
                      lineHeight: 1,
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <span className="form-hint">
              Changes take effect after clicking Save All Settings below.
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">SLA Resolution Targets (Hours)</h2>
          </div>
          <div className="card-body">
            <form id="sla-settings-form" onSubmit={handleSaveSettings} className="form-stack">
              {TICKET_PRIORITIES.slice().reverse().map((prio) => (
                <div key={prio} className="form-group">
                  <label htmlFor={`sla-${prio}`} className="form-label">
                    {PRIORITY_META[prio]?.label || prio} Priority Deadline (Hours)
                  </label>
                  <input
                    id={`sla-${prio}`}
                    type="number"
                    min={1}
                    max={720}
                    className="form-control"
                    value={slaHours[prio] ?? ''}
                    onChange={(e) =>
                      setSlaHours((prev) => ({ ...prev, [prio]: Number(e.target.value) }))
                    }
                    disabled={saving}
                  />
                </div>
              ))}

              <div style={{ paddingTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving Settings...' : 'Save All Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
