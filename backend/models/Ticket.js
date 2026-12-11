const mongoose = require('mongoose');
const { attachmentSubSchema } = require('./AttachmentSchema');
const {
  PRIORITY_RANK,
  TICKET_PRIORITY,
  TICKET_PRIORITIES,
  TICKET_STATUS,
  TICKET_STATUSES,
} = require('../utils/constants');

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: [true, 'Ticket number is required'],
      unique: true,
      trim: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      minlength: [5, 'Subject must be at least 5 characters'],
      maxlength: [150, 'Subject cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      minlength: [2, 'Category must be at least 2 characters'],
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: TICKET_PRIORITIES,
        message: 'Invalid ticket priority',
      },
      default: TICKET_PRIORITY.MEDIUM,
    },
    priorityRank: {
      type: Number,
      default: PRIORITY_RANK[TICKET_PRIORITY.MEDIUM],
      index: true,
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: TICKET_STATUSES,
        message: 'Invalid ticket status',
      },
      default: TICKET_STATUS.OPEN,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Ticket creator is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    watchers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
      index: true,
    },
    slaDueAt: {
      type: Date,
      default: null,
      index: true,
    },
    slaOverridden: {
      type: Boolean,
      default: false,
    },
    firstResponseAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    attachments: {
      type: [attachmentSubSchema],
      default: [],
    },
    reopenCount: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.pre('save', function syncPriorityRank(next) {
  this.priorityRank = PRIORITY_RANK[this.priority] || PRIORITY_RANK[TICKET_PRIORITY.MEDIUM];
  next();
});

ticketSchema.index({ isDeleted: 1, createdAt: -1 });
ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });

ticketSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Ticket', ticketSchema);
