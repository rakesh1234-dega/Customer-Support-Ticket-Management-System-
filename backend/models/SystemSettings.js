const mongoose = require('mongoose');
const { DEFAULT_SLA_HOURS, TICKET_CATEGORIES } = require('../utils/constants');

const systemSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    categories: {
      type: [String],
      default: () => [...TICKET_CATEGORIES],
    },
    slaHoursByPriority: {
      LOW: { type: Number, min: 1, max: 720, default: DEFAULT_SLA_HOURS.LOW },
      MEDIUM: { type: Number, min: 1, max: 720, default: DEFAULT_SLA_HOURS.MEDIUM },
      HIGH: { type: Number, min: 1, max: 720, default: DEFAULT_SLA_HOURS.HIGH },
      URGENT: { type: Number, min: 1, max: 720, default: DEFAULT_SLA_HOURS.URGENT },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

systemSettingsSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
