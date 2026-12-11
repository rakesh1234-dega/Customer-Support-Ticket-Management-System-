const mongoose = require('mongoose');
const { ACTIVITY_ACTIONS } = require('../utils/constants');

const ticketActivitySchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: [true, 'Ticket reference is required'],
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor reference is required'],
    },
    action: {
      type: String,
      required: [true, 'Activity action is required'],
      enum: {
        values: Object.values(ACTIVITY_ACTIONS),
        message: 'Invalid activity action',
      },
    },
    previousValue: {
      type: String,
      default: null,
    },
    newValue: {
      type: String,
      default: null,
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ticketActivitySchema.index({ ticket: 1, createdAt: 1 });

ticketActivitySchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('TicketActivity', ticketActivitySchema);
