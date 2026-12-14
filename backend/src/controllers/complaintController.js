const Complaint = require('../../../database/models/Complaint');
const ComplaintAttachment = require('../../../database/models/ComplaintAttachment');

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const hasValidFileSignature = (file) => {
  const { buffer, mimetype } = file;
  if (mimetype === 'application/pdf') return buffer.subarray(0, 5).toString() === '%PDF-';
  if (mimetype === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimetype === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimetype === 'image/gif') return ['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString());
  if (mimetype === 'image/webp') return buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  return false;
};

const createComplaint = asyncHandler(async (req, res) => {
  const { name, email, category, subject, description, priority } = req.body;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name || !email || !category || !subject || !description) {
    return res.status(400).json({ success: false, message: 'Please fill in all required fields' });
  }
  if (!emailPattern.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
  }

  const files = req.files || [];
  if (files.some((file) => !hasValidFileSignature(file))) {
    return res.status(400).json({ success: false, message: 'A proof file does not match its declared file type.' });
  }

  const complaint = await Complaint.create({ name, email, category, subject, description, priority, user: req.user.id });
  if (files.length) {
    try {
      const storedFiles = await ComplaintAttachment.insertMany(files.map((file) => ({
        complaint: complaint._id,
        filename: file.originalname.replace(/[\u0000-\u001f\u007f]/g, '').replace(/[^\x20-\x7e]/g, '_').split(/[\\/]/).pop().slice(-180) || 'proof',
        contentType: file.mimetype,
        size: file.size,
        data: file.buffer,
      })));
      complaint.attachments = storedFiles.map((file) => ({
        attachmentId: file._id,
        filename: file.filename,
        contentType: file.contentType,
        size: file.size,
      }));
      await complaint.save();
    } catch (error) {
      await ComplaintAttachment.deleteMany({ complaint: complaint._id });
      await Complaint.findByIdAndDelete(complaint._id);
      throw error;
    }
  }

  res.status(201).json({ success: true, data: complaint, message: 'Complaint submitted successfully' });
});

const getComplaints = asyncHandler(async (req, res) => {
  const { status, priority, search } = req.query;
  const filter = {};
  if (status && status !== 'All') filter.status = status;
  if (priority && priority !== 'All') filter.priority = priority;
  if (search) {
    filter.$or = [
      { ticketId: { $regex: search, $options: 'i' } },
      { subject: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
    ];
  }
  const complaints = await Complaint.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: complaints.length, data: complaints });
});

const getComplaintByTicket = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findOne({ ticketId: req.params.ticketId.trim().toUpperCase() })
    .select('ticketId status category subject priority createdAt adminResponse')
    .lean();
  if (!complaint) return res.status(404).json({ success: false, message: 'Complaint ticket not found' });
  res.json({ success: true, data: complaint });
});

const updateComplaint = asyncHandler(async (req, res) => {
  const allowed = ['status', 'priority', 'adminResponse'];
  const updates = {};
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const complaint = await Complaint.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
  res.json({ success: true, data: complaint, message: 'Complaint updated successfully' });
});

const addComplaintMessage = asyncHandler(async (req, res) => {
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content) return res.status(400).json({ success: false, message: 'Message cannot be empty' });
  if (content.length > 2000) return res.status(400).json({ success: false, message: 'Message cannot exceed 2000 characters' });

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });

  if (!complaint.messages.length && complaint.adminResponse) {
    complaint.messages.push({
      senderRole: 'admin',
      senderName: 'Administrator',
      content: complaint.adminResponse,
      createdAt: complaint.updatedAt || complaint.createdAt || new Date(),
    });
  }

  complaint.messages.push({
    senderRole: 'admin',
    senderName: req.user.name || 'Administrator',
    content,
  });
  complaint.adminResponse = content;
  await complaint.save();

  res.status(201).json({ success: true, data: complaint, message: 'Message sent successfully' });
});

const deleteComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findByIdAndDelete(req.params.id);
  if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
  res.json({ success: true, message: 'Complaint deleted successfully' });
});

const getStats = asyncHandler(async (req, res) => {
  const [total, open, resolved, urgent] = await Promise.all([
    Complaint.countDocuments(),
    Complaint.countDocuments({ status: { $in: ['Submitted', 'In Review'] } }),
    Complaint.countDocuments({ status: { $in: ['Resolved', 'Closed'] } }),
    Complaint.countDocuments({ priority: 'Urgent', status: { $nin: ['Resolved', 'Closed'] } }),
  ]);
  res.json({ success: true, data: { total, open, resolved, urgent } });
});

const getMyComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json({ success: true, count: complaints.length, data: complaints });
});

const getComplaintAttachment = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
  if (req.user.role !== 'admin' && String(complaint.user) !== req.user.id) {
    return res.status(403).json({ success: false, message: 'You cannot access this proof file' });
  }

  const attachment = await ComplaintAttachment.findOne({
    _id: req.params.attachmentId,
    complaint: req.params.id,
  });
  if (!attachment) return res.status(404).json({ success: false, message: 'Proof file not found' });

  const filename = attachment.filename.replace(/["\\\r\n]/g, '_');
  res.set({
    'Content-Type': attachment.contentType,
    'Content-Length': attachment.size,
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.send(attachment.data);
});

module.exports = { createComplaint, getComplaints, getComplaintByTicket, updateComplaint, addComplaintMessage, deleteComplaint, getStats, getMyComplaints, getComplaintAttachment };
