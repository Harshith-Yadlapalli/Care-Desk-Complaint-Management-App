const request = require('supertest');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'complaints-test-secret';
process.env.JWT_SECRET = JWT_SECRET;
const authHeader = (role = 'user') => ({
  Authorization: `Bearer ${jwt.sign({ id: 'test-user-id', role }, JWT_SECRET)}`,
});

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
  findOne: (query) => ({
    select: () => ({
      lean: async () => {
        const item = records.find((entry) => entry.ticketId === query.ticketId);
        if (!item) return null;
        const publicFields = ['ticketId', 'status', 'category', 'subject', 'priority', 'createdAt', 'adminResponse'];
        return Object.fromEntries(publicFields.map((field) => [field, item[field]]));
      },
    }),
  }),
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
  }).set(authHeader());
  expect(created.statusCode).toBe(201);
  expect(created.body.data.ticketId).toMatch(/^CMP-/);

  const tracked = await request(app).get(`/api/complaints/track/${created.body.data.ticketId}`);
  expect(tracked.statusCode).toBe(200);
  expect(tracked.body.data.status).toBe('Submitted');
  expect(tracked.body.data).not.toHaveProperty('name');
  expect(tracked.body.data).not.toHaveProperty('email');
  expect(tracked.body.data).not.toHaveProperty('description');
  expect(tracked.body.data).not.toHaveProperty('user');
});

test('rejects invalid complaint data', async () => {
  const response = await request(app).post('/api/complaints').set(authHeader()).send({ name: 'A', email: 'bad-email' });
  expect(response.statusCode).toBe(400);
});

test('requires authentication to create complaints', async () => {
  const response = await request(app).post('/api/complaints').send({});
  expect(response.statusCode).toBe(401);
});

test('restricts complaint administration to admins', async () => {
  const list = await request(app).get('/api/complaints').set(authHeader());
  const stats = await request(app).get('/api/complaints/stats').set(authHeader());
  expect(list.statusCode).toBe(403);
  expect(stats.statusCode).toBe(403);
});

test('updates priority and admin response', async () => {
  const created = await request(app).post('/api/complaints').send({
    name: 'Admin Test',
    email: 'admin@example.com',
    category: 'Billing',
    subject: 'Incorrect invoice',
    description: 'A charge does not match the agreed plan.',
    priority: 'Low'
  }).set(authHeader());
  const updated = await request(app).patch(`/api/complaints/${created.body.data._id}`).send({
    status: 'Resolved',
    priority: 'Urgent',
    adminResponse: 'The billing team has corrected the invoice.'
  }).set(authHeader('admin'));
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
  }).set(authHeader());
  const response = await request(app).get('/api/complaints/stats').set(authHeader('admin'));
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
  }).set(authHeader());
  const deleted = await request(app).delete(`/api/complaints/${created.body.data._id}`).set(authHeader('admin'));
  expect(deleted.statusCode).toBe(200);
  expect(deleted.body.success).toBe(true);
});
