const SystemSettings = require('../models/SystemSettings');
const ApiError = require('../utils/ApiError');
const {
  DEFAULT_SLA_HOURS,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} = require('../utils/constants');

async function getSettings() {
  let settings;
  try {
    settings = await SystemSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $setOnInsert: {
          key: 'default',
          categories: [...TICKET_CATEGORIES],
          slaHoursByPriority: { ...DEFAULT_SLA_HOURS },
        },
      },
      { upsert: true, new: true }
    ).lean();
  } catch (err) {
    if (err.code === 11000) {
      settings = await SystemSettings.findOne({ key: 'default' }).lean();
    } else {
      throw err;
    }
  }
  return { settings };
}

async function updateSettings({ categories, slaHoursByPriority }, adminUser) {
  const { settings: current } = await getSettings();
  const nextCategories = [];

  if (categories !== undefined) {
    if (!Array.isArray(categories) || categories.length === 0) {
      throw new ApiError(400, 'At least one ticket category is required.');
    }
    const seen = new Set();
    for (const raw of categories) {
      const cleaned = String(raw || '').trim();
      if (cleaned.length < 2 || cleaned.length > 60) {
        throw new ApiError(400, 'Each category name must be between 2 and 60 characters.');
      }
      const lowerKey = cleaned.toLowerCase();
      if (!seen.has(lowerKey)) {
        seen.add(lowerKey);
        nextCategories.push(cleaned);
      }
    }
    if (nextCategories.length === 0) {
      throw new ApiError(400, 'At least one valid category is required.');
    }
  }

  const nextSla = { ...current.slaHoursByPriority };
  if (slaHoursByPriority !== undefined) {
    for (const prio of TICKET_PRIORITIES) {
      if (slaHoursByPriority[prio] !== undefined) {
        const hours = Number(slaHoursByPriority[prio]);
        if (!Number.isFinite(hours) || hours < 1 || hours > 720) {
          throw new ApiError(400, `SLA hours for ${prio} must be between 1 and 720 hours.`);
        }
        nextSla[prio] = Math.round(hours);
      }
    }
  }

  const updated = await SystemSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        ...(categories !== undefined ? { categories: nextCategories } : {}),
        slaHoursByPriority: nextSla,
        updatedBy: adminUser._id,
      },
    },
    { upsert: true, new: true }
  ).lean();

  return { settings: updated };
}

async function assertValidCategory(category) {
  const { settings } = await getSettings();
  const trimmed = String(category || '').trim();
  const matched = settings.categories.find((c) => c === trimmed);
  if (!matched) {
    throw new ApiError(400, 'Please select a valid ticket category.');
  }
  return matched;
}

async function calculateSlaDueDate(priority, fromDate = new Date()) {
  const { settings } = await getSettings();
  const hours = settings.slaHoursByPriority?.[priority] || DEFAULT_SLA_HOURS[priority] || 48;
  return new Date(new Date(fromDate).getTime() + hours * 60 * 60 * 1000);
}

module.exports = {
  getSettings,
  updateSettings,
  assertValidCategory,
  calculateSlaDueDate,
};
