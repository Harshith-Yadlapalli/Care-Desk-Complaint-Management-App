const express = require('express');
const {
  createComplaint,
  getComplaints,
  getComplaintByTicket,
  updateComplaint,
  deleteComplaint,
  getStats,
} = require('../controllers/complaintController');

const router = express.Router();

router.get('/stats', getStats);
router.get('/track/:ticketId', getComplaintByTicket);
router.route('/').post(createComplaint).get(getComplaints);
router.route('/:id').patch(updateComplaint).delete(deleteComplaint);

module.exports = router;
