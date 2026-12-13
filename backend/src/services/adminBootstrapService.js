const User = require('../../../database/models/User');
const validatePassword = require('../utils/validatePassword');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function accountError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function createAdminAccount({ name, email, password }) {
  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';
  if (!normalizedName || !normalizedEmail || !password) {
    throw accountError('Name, email, and password are required', 400);
  }
  if (!emailPattern.test(normalizedEmail)) {
    throw accountError('Please enter a valid email address', 400);
  }

  const passwordError = validatePassword(password);
  if (passwordError) throw accountError(passwordError, 400);

  if (await User.findOne({ email: normalizedEmail })) {
    throw accountError('An account already exists with this email', 409);
  }

  try {
    return await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password,
      role: 'admin',
    });
  } catch (error) {
    if (error.code === 11000) throw accountError('An account already exists with this email', 409);
    throw error;
  }
}

module.exports = { createAdminAccount };
