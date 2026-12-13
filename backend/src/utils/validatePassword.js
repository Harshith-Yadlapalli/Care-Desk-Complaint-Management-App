function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/;'`~]/.test(password)) {
    return 'Password must contain uppercase, lowercase, number, and symbol';
  }
  return null;
}

module.exports = validatePassword;
