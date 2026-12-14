const express = require('express');
const {
  createComplaint,
  getComplaints,
  getComplaintByTicket,
  updateComplaint,
  addComplaintMessage,
  deleteComplaint,
  getStats,
  getMyComplaints,
  getComplaintAttachment,
} = require('../controllers/complaintController');
const { protect, requireAdmin } = require('../middleware/auth');
const uploadProofs = require('../middleware/uploadProofs');

const router = express.Router();

router.get('/track/:ticketId', getComplaintByTicket);
router.get('/mine', protect, getMyComplaints);
router.get('/stats', protect, requireAdmin, getStats);
router.route('/').post(protect, uploadProofs, createComplaint).get(protect, requireAdmin, getComplaints);
router.get('/:id/attachments/:attachmentId', protect, getComplaintAttachment);
router.post('/:id/messages', protect, requireAdmin, addComplaintMessage);
router.route('/:id').patch(protect, requireAdmin, updateComplaint).delete(protect, requireAdmin, deleteComplaint);

module.exports = router;
