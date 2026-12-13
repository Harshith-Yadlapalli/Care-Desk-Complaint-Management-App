const express = require('express');
const {
  signup,
  createAdmin,
  getInitialAdminSetupStatus,
  createInitialAdmin,
  loginUser,
  loginAdmin,
  getRegisteredEmails,
  me,
  updateMe,
  updatePassword,
  deleteMe,
} = require('../controllers/authController');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.post('/signup', signup);
router.get('/admin/initial-setup', getInitialAdminSetupStatus);
router.post('/admin/initial-setup', createInitialAdmin);
router.post('/admin/signup', protect, requireAdmin, createAdmin);
router.post('/user/login', loginUser);
router.post('/admin/login', loginAdmin);
router.get('/registered-emails', protect, requireAdmin, getRegisteredEmails);
router.get('/me', protect, me);
router.patch('/me', protect, updateMe);
router.patch('/me/password', protect, updatePassword);
router.delete('/me', protect, deleteMe);

module.exports = router;
