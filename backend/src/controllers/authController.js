const jwt = require('jsonwebtoken');
const User = require('../../../database/models/User');
const Complaint = require('../../../database/models/Complaint');
const validatePassword = require('../utils/validatePassword');
const { createAdminAccount: provisionAdminAccount } = require('../services/adminBootstrapService');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isLocalRequest = (req) => {
  const address = req.ip || '';
  return address === '::1' || address === '127.0.0.1' || address === '::ffff:127.0.0.1';
};

const signToken = (user) => jwt.sign(
  { id: user._id, role: user.role, name: user.name },
  process.env.JWT_SECRET || 'development-secret-change-me',
  { expiresIn: '7d' }
);

const sendUser = (user, res, statusCode = 200) => {
  const token = signToken(user);
  res.status(statusCode).json({
    success: true,
    token,
    data: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      address: user.address || '',
      role: user.role,
    },
  });
};

exports.signup = async (req, res, next) => {
  try {
    const { name, email, password, role = 'user' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }
    if (role !== 'user') {
      return res.status(403).json({
        success: false,
        message: 'Public signup is limited to user accounts. Create administrator accounts with npm run admin:create.',
      });
    }
    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ success: false, message: passwordError });

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) return res.status(409).json({ success: false, message: 'An account already exists with this email' });

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: 'user',
    });
    sendUser(user, res, 201);
  } catch (error) { next(error); }
};

exports.createAdmin = async (req, res, next) => {
  try {
    const user = await provisionAdminAccount(req.body || {});
    res.status(201).json({
      success: true,
      message: 'Administrator account created successfully.',
      data: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) { next(error); }
};

exports.getInitialAdminSetupStatus = async (req, res, next) => {
  try {
    if (!isLocalRequest(req)) return res.json({ success: true, available: false });
    const adminCount = await User.countDocuments({ role: 'admin' });
    res.json({ success: true, available: adminCount === 0 });
  } catch (error) { next(error); }
};

exports.createInitialAdmin = async (req, res, next) => {
  try {
    if (!isLocalRequest(req)) {
      return res.status(403).json({ success: false, message: 'Initial administrator setup is available only on this computer.' });
    }
    if (await User.countDocuments({ role: 'admin' }) > 0) {
      return res.status(409).json({ success: false, message: 'An administrator account already exists.' });
    }
    const user = await provisionAdminAccount(req.body || {});
    sendUser(user, res, 201);
  } catch (error) { next(error); }
};

const loginForRole = (requiredRole) => async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (user.role !== requiredRole) {
      return res.status(403).json({
        success: false,
        message: requiredRole === 'admin'
          ? 'This account does not have administrator access.'
          : 'Administrator accounts must use administrator sign-in.',
      });
    }
    sendUser(user, res);
  } catch (error) { next(error); }
};

exports.loginUser = loginForRole('user');
exports.loginAdmin = loginForRole('admin');

exports.getRegisteredEmails = async (req, res, next) => {
  try {
    const users = await User.find({}, { email: 1, _id: 0 });
    res.json({ success: true, data: users.map((user) => user.email) });
  } catch (error) { next(error); }
};

exports.updateMe = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.toLowerCase().trim() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const address = typeof req.body.address === 'string' ? req.body.address.trim() : '';
    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required' });
    }
    if (!emailPattern.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }
    if (phone.length > 30 || address.length > 250) {
      return res.status(400).json({ success: false, message: 'Phone number or address is too long' });
    }

    const existing = await User.findOne({ email });
    if (existing && String(existing._id) !== req.user.id) {
      return res.status(409).json({ success: false, message: 'An account already exists with this email' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    user.name = name;
    user.email = email;
    user.phone = phone;
    user.address = address;
    await user.save();
    sendUser(user, res);
  } catch (error) { next(error); }
};

exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new passwords are required' });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) return res.status(400).json({ success: false, message: passwordError });
    user.password = newPassword;
    await user.save();
    sendUser(user, res);
  } catch (error) { next(error); }
};

exports.deleteMe = async (req, res, next) => {
  try {
    const { currentPassword } = req.body;
    if (!currentPassword) {
      return res.status(400).json({ success: false, message: 'Password confirmation is required' });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ success: false, message: 'Password is incorrect' });
    }
    if (user.role === 'admin' && await User.countDocuments({ role: 'admin' }) <= 1) {
      return res.status(409).json({ success: false, message: 'The last administrator account cannot be deleted' });
    }

    await Complaint.updateMany(
      { user: user._id },
      { $set: { user: null, name: 'Deleted user', email: 'deleted@account.invalid' } },
    );
    await User.findByIdAndDelete(user._id);
    res.json({ success: true, message: 'Account deleted. Submitted complaints were anonymized.' });
  } catch (error) { next(error); }
};

exports.me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        address: user.address || '',
        role: user.role,
      },
    });
  } catch (error) { next(error); }
};
