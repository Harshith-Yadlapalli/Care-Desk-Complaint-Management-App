const mongoose = require('mongoose');
const crypto = require('crypto');

const complaintSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      unique: true,
      index: true,
      default: () => `CMP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: { type: String, required: [true, 'Email is required'], trim: true, lowercase: true, maxlength: 120 },
    category: { type: String, required: [true, 'Category is required'], enum: ['Infrastructure', 'Service', 'Product', 'Billing', 'Other'] },
    subject: { type: String, required: [true, 'Subject is required'], trim: true, maxlength: 140 },
    description: { type: String, required: [true, 'Description is required'], trim: true, minlength: 10, maxlength: 2000 },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: { type: String, enum: ['Submitted', 'In Review', 'Resolved', 'Closed'], default: 'Submitted' },
    adminResponse: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Complaint', complaintSchema);
