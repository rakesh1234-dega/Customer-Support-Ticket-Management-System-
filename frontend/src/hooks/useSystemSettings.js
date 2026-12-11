import { useCallback, useEffect, useState } from 'react';
import { settingsService } from '../services/settingsService';
import { DEFAULT_SLA_HOURS, TICKET_CATEGORIES } from '../utils/constants';

export function useSystemSettings() {
  const [settings, setSettings] = useState({
    categories: TICKET_CATEGORIES,
    slaHoursByPriority: DEFAULT_SLA_HOURS,
  });
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await settingsService.getSettings();
      if (data?.settings) {
        setSettings(data.settings);
      }
    } catch {
      // Keep default fallback categories/SLA if unauthenticated or transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    const handleUpdated = () => fetchSettings();
    window.addEventListener('stms:settings-updated', handleUpdated);
    return () => window.removeEventListener('stms:settings-updated', handleUpdated);
  }, [fetchSettings]);

  return {
    settings,
    categories: settings.categories?.length ? settings.categories : TICKET_CATEGORIES,
    slaHoursByPriority: settings.slaHoursByPriority || DEFAULT_SLA_HOURS,
    loading,
    reloadSettings: fetchSettings,
  };
}
