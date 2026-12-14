const mongoose = require('mongoose');

const complaintAttachmentSchema = new mongoose.Schema({
  complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
  filename: { type: String, required: true, trim: true, maxlength: 180 },
  contentType: { type: String, enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'], required: true },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  data: { type: Buffer, required: true },
}, { timestamps: true });

module.exports = mongoose.model('ComplaintAttachment', complaintAttachmentSchema);
