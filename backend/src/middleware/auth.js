const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const token = authorization.split(' ')[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'development-secret-change-me');
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired session' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator access required' });
  }
  next();
};

module.exports = { protect, requireAdmin };
