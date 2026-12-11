const mongoose = require('mongoose');

const resolutionHistorySchema = new mongoose.Schema(
  {
    solution: { type: String, required: true, trim: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resolvedAt: { type: Date, required: true },
    rejectionReason: { type: String, trim: true, default: '' },
    rejectedAt: { type: Date, default: null },
  },
  { _id: false }
);

const resolutionSchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: [true, 'Ticket reference is required'],
      unique: true,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Resolver reference is required'],
    },
    solution: {
      type: String,
      required: [true, 'Resolution details are required'],
      trim: true,
      minlength: [10, 'Resolution must be at least 10 characters'],
      maxlength: [5000, 'Resolution cannot exceed 5000 characters'],
    },
    resolvedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['SUBMITTED', 'ACCEPTED', 'REJECTED'],
      default: 'SUBMITTED',
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
    rating: {
      type: Number,
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      default: null,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: [1000, 'Feedback cannot exceed 1000 characters'],
      default: '',
    },
    ratedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [resolutionHistorySchema],
      default: [],
    },
  },
  {
    timestamps: false,
  }
);

resolutionSchema.index({ resolvedBy: 1 });

resolutionSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Resolution', resolutionSchema);
