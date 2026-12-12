const express = require('express');
const {
  createComplaint,
  getComplaints,
  getComplaintByTicket,
  updateComplaint,
  deleteComplaint,
  getStats,
  getMyComplaints,
} = require('../controllers/complaintController');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/track/:ticketId', getComplaintByTicket);
router.get('/mine', protect, getMyComplaints);
router.get('/stats', protect, requireAdmin, getStats);
router.route('/').post(protect, createComplaint).get(protect, requireAdmin, getComplaints);
router.route('/:id').patch(protect, requireAdmin, updateComplaint).delete(protect, requireAdmin, deleteComplaint);

module.exports = router;
