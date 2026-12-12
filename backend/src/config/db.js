const connectDatabase = require('../../../database/connection');

const connectDB = async () => {
  const connection = await connectDatabase(process.env.MONGO_URI);
  console.log(`MongoDB connected: ${connection.host}`);
};

module.exports = connectDB;
