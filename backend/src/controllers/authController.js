const jwt = require('jsonwebtoken');
const User = require('../../../database/models/User');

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
    data: { id: user._id, name: user.name, email: user.email, role: user.role },
  });
};

exports.signup = async (req, res, next) => {
  try {
    const { name, email, password, role = 'user', adminCode } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    let accountRole = 'user';
    if (role === 'admin') {
      if (adminCode !== (process.env.ADMIN_SIGNUP_CODE || 'CAREDESK-ADMIN')) {
        return res.status(403).json({ success: false, message: 'Invalid administrator signup code' });
      }
      accountRole = 'admin';
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) return res.status(409).json({ success: false, message: 'An account already exists with this email' });

    const user = await User.create({ name, email, password, role: accountRole });
    sendUser(user, res, 201);
  } catch (error) { next(error); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    sendUser(user, res);
  } catch (error) { next(error); }
};

exports.me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
    res.json({ success: true, data: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
};
