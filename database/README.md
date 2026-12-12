# Database

This folder contains MongoDB configuration and Mongoose models used by the CareDesk backend.

- `connection.js` opens the MongoDB connection.
- `models/Complaint.js` stores complaint records.
- `models/User.js` stores user and administrator accounts.

MongoDB URI configuration is read from `backend/.env` through `MONGO_URI`.
