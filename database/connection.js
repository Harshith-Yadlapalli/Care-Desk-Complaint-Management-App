const mongoose = require('mongoose');

async function connectDatabase(uri) {
  if (!uri) throw new Error('MONGO_URI is not configured');
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = connectDatabase;
