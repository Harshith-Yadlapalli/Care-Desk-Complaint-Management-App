const request = require('supertest');

jest.mock('../src/middleware/auth', () => ({
  protect: (req, res, next) => { req.user = { id: 'test-user-id', role: 'admin' }; next(); },
  requireAdmin: (req, res, next) => next(),
}));

const records = [];

jest.mock('../../database/models/Complaint', () => ({
  create: async (data) => {
    const item = {
      _id: `id-${records.length + 1}`,
      ticketId: `CMP-${Date.now().toString().slice(-8)}-TEST`,
      status: 'Submitted',
      adminResponse: '',
      createdAt: new Date().toISOString(),
      ...data
    };
    records.push(item);
    return item;
  },
  find: () => ({ sort: async () => records }),
  findOne: async (query) => records.find((item) => item.ticketId === query.ticketId) || null,
  findByIdAndUpdate: async (id, updates) => {
    const item = records.find((entry) => entry._id === id);
    return item ? Object.assign(item, updates) : null;
  },
  findByIdAndDelete: async (id) => {
    const index = records.findIndex((entry) => entry._id === id);
    return index >= 0 ? records.splice(index, 1)[0] : null;
  },
  countDocuments: async (filter) => {
    if (!filter) return records.length;
    if (filter.status?.$in) return records.filter((item) => filter.status.$in.includes(item.status)).length;
    if (filter.priority) return records.filter((item) => item.priority === 'Urgent').length;
    return records.length;
  }
}));

const app = require('../src/app');

beforeEach(() => records.splice(0));

test('health endpoint responds', async () => {
  const response = await request(app).get('/api/health');
  expect(response.statusCode).toBe(200);
  expect(response.body.success).toBe(true);
});

test('creates and tracks a complaint', async () => {
  const created = await request(app).post('/api/complaints').send({
    name: 'Test User',
    email: 'test@example.com',
    category: 'Service',
    subject: 'Internet interruption',
    description: 'The internet service is unavailable for several hours.',
    priority: 'High'
  });
  expect(created.statusCode).toBe(201);
  expect(created.body.data.ticketId).toMatch(/^CMP-/);

  const tracked = await request(app).get(`/api/complaints/track/${created.body.data.ticketId}`);
  expect(tracked.statusCode).toBe(200);
  expect(tracked.body.data.status).toBe('Submitted');
});

test('rejects invalid complaint data', async () => {
  const response = await request(app).post('/api/complaints').send({ name: 'A', email: 'bad-email' });
  expect(response.statusCode).toBe(400);
});

test('updates priority and admin response', async () => {
  const created = await request(app).post('/api/complaints').send({
    name: 'Admin Test',
    email: 'admin@example.com',
    category: 'Billing',
    subject: 'Incorrect invoice',
    description: 'A charge does not match the agreed plan.',
    priority: 'Low'
  });
  const updated = await request(app).patch(`/api/complaints/${created.body.data._id}`).send({
    status: 'Resolved',
    priority: 'Urgent',
    adminResponse: 'The billing team has corrected the invoice.'
  });
  expect(updated.statusCode).toBe(200);
  expect(updated.body.data.status).toBe('Resolved');
  expect(updated.body.data.priority).toBe('Urgent');
});

test('returns dashboard statistics', async () => {
  await request(app).post('/api/complaints').send({
    name: 'Stats User',
    email: 'stats@example.com',
    category: 'Product',
    subject: 'Feature issue',
    description: 'The feature does not respond correctly.',
    priority: 'Urgent'
  });
  const response = await request(app).get('/api/complaints/stats');
  expect(response.statusCode).toBe(200);
  expect(response.body.data.total).toBe(1);
  expect(response.body.data.open).toBe(1);
});

test('deletes a complaint', async () => {
  const created = await request(app).post('/api/complaints').send({
    name: 'Delete User',
    email: 'delete@example.com',
    category: 'Other',
    subject: 'Remove this record',
    description: 'This record should be removable by an administrator.',
    priority: 'Low'
  });
  const deleted = await request(app).delete(`/api/complaints/${created.body.data._id}`);
  expect(deleted.statusCode).toBe(200);
  expect(deleted.body.success).toBe(true);
});
