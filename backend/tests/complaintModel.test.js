const mongoose = require('mongoose');
const Complaint = require('../../database/models/Complaint');

test('generates a ticket ID when a complaint document is created', () => {
  const complaint = new Complaint({
    user: new mongoose.Types.ObjectId(),
    name: 'Test User',
    email: 'test@example.com',
    category: 'Service',
    subject: 'Test complaint',
    description: 'This is a test complaint description.',
  });

  expect(complaint.ticketId).toMatch(/^CMP-\d{8}-[A-F0-9]{16}$/);
});
