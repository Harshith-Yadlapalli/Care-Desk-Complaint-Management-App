const Complaint = require('../../../database/models/Complaint');

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const createComplaint = asyncHandler(async (req, res) => {
  const { name, email, category, subject, description, priority } = req.body;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name || !email || !category || !subject || !description) {
    return res.status(400).json({ success: false, message: 'Please fill in all required fields' });
  }
  if (!emailPattern.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
  }

  const complaint = await Complaint.create({ name, email, category, subject, description, priority, user: req.user.id });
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

module.exports = { createComplaint, getComplaints, getComplaintByTicket, updateComplaint, deleteComplaint, getStats, getMyComplaints };
