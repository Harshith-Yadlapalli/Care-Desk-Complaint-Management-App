const request = require('supertest');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'complaints-test-secret';
process.env.JWT_SECRET = JWT_SECRET;
const authHeader = (role = 'user') => ({
  Authorization: `Bearer ${jwt.sign({ id: 'test-user-id', role, name: 'Test Admin' }, JWT_SECRET)}`,
});

const records = [];
const attachmentRecords = [];

jest.mock('../../database/models/Complaint', () => ({
  create: async (data) => {
    const item = {
      _id: `id-${records.length + 1}`,
      ticketId: `CMP-${Date.now().toString().slice(-8)}-TEST`,
      status: 'Submitted',
      adminResponse: '',
      messages: [],
      createdAt: new Date().toISOString(),
      ...data
    };
    item.save = async function save() { return this; };
    records.push(item);
    return item;
  },
  findById: async (id) => records.find((entry) => entry._id === id) || null,
  find: () => ({ sort: async () => records }),
  findOne: (query) => ({
    select: () => ({
      lean: async () => {
        const item = records.find((entry) => entry.ticketId === query.ticketId);
        if (!item) return null;
        const publicFields = ['ticketId', 'status', 'category', 'subject', 'priority', 'createdAt', 'adminResponse', 'messages'];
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

jest.mock('../../database/models/ComplaintAttachment', () => ({
  insertMany: async (items) => {
    const stored = items.map((item) => ({ _id: `attachment-${attachmentRecords.length + 1}`, ...item }));
    attachmentRecords.push(...stored);
    return stored;
  },
  deleteMany: async ({ complaint }) => {
    const remaining = attachmentRecords.filter((item) => item.complaint !== complaint);
    attachmentRecords.splice(0, attachmentRecords.length, ...remaining);
  },
  findOne: async (query) => attachmentRecords.find((item) => item._id === query._id && item.complaint === query.complaint) || null,
}));

const app = require('../src/app');

beforeEach(() => {
  records.splice(0);
  attachmentRecords.splice(0);
});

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

test('stores proof files and permits only the owner or an admin to download them', async () => {
  const created = await request(app)
    .post('/api/complaints')
    .set(authHeader())
    .field('name', 'Proof User')
    .field('email', 'proof@example.com')
    .field('category', 'Service')
    .field('subject', 'Damaged delivery')
    .field('description', 'The item arrived damaged and needs review.')
    .attach('attachments', Buffer.from('%PDF-1.4 proof'), {
      filename: 'delivery-proof.pdf',
      contentType: 'application/pdf',
    });

  expect(created.statusCode).toBe(201);
  expect(created.body.data.attachments).toHaveLength(1);
  expect(created.body.data.attachments[0]).toMatchObject({
    filename: 'delivery-proof.pdf',
    contentType: 'application/pdf',
  });

  const ownerDownload = await request(app)
    .get(`/api/complaints/${created.body.data._id}/attachments/${created.body.data.attachments[0].attachmentId}`)
    .set(authHeader());
  expect(ownerDownload.statusCode).toBe(200);
  expect(ownerDownload.body.toString()).toBe('%PDF-1.4 proof');

  const forbidden = await request(app)
    .get(`/api/complaints/${created.body.data._id}/attachments/${created.body.data.attachments[0].attachmentId}`)
    .set({ Authorization: `Bearer ${jwt.sign({ id: 'another-user', role: 'user' }, JWT_SECRET)}` });
  expect(forbidden.statusCode).toBe(403);

  const downloaded = await request(app)
    .get(`/api/complaints/${created.body.data._id}/attachments/${created.body.data.attachments[0].attachmentId}`)
    .set(authHeader('admin'));
  expect(downloaded.statusCode).toBe(200);
  expect(downloaded.headers['content-type']).toContain('application/pdf');
  expect(downloaded.body.toString()).toBe('%PDF-1.4 proof');
});

test('rejects a proof file whose content does not match its declared type', async () => {
  const response = await request(app)
    .post('/api/complaints')
    .set(authHeader())
    .field('name', 'Proof User')
    .field('email', 'proof@example.com')
    .field('category', 'Service')
    .field('subject', 'Damaged delivery')
    .field('description', 'The item arrived damaged and needs review.')
    .attach('attachments', Buffer.from('not a PDF'), {
      filename: 'delivery-proof.pdf',
      contentType: 'application/pdf',
    });

  expect(response.statusCode).toBe(400);
  expect(records).toHaveLength(0);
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

test('appends admin replies and preserves a legacy response in the conversation', async () => {
  const created = await request(app).post('/api/complaints').send({
    name: 'Chat User',
    email: 'chat@example.com',
    category: 'Service',
    subject: 'Delivery question',
    description: 'I need an update about my delivery.',
  }).set(authHeader());
  const complaint = records[0];
  complaint.adminResponse = 'We are checking your delivery.';

  const forbidden = await request(app)
    .post(`/api/complaints/${created.body.data._id}/messages`)
    .send({ content: 'A customer cannot send an admin reply.' })
    .set(authHeader('user'));
  expect(forbidden.statusCode).toBe(403);

  const firstReply = await request(app)
    .post(`/api/complaints/${created.body.data._id}/messages`)
    .send({ content: 'Your delivery is on the way.' })
    .set(authHeader('admin'));
  expect(firstReply.statusCode).toBe(201);
  expect(firstReply.body.data.messages.map((message) => message.content)).toEqual([
    'We are checking your delivery.',
    'Your delivery is on the way.',
  ]);
  expect(firstReply.body.data.messages[1].senderName).toBe('Test Admin');
  expect(firstReply.body.data.adminResponse).toBe('Your delivery is on the way.');

  const secondReply = await request(app)
    .post(`/api/complaints/${created.body.data._id}/messages`)
    .send({ content: 'It should arrive tomorrow.' })
    .set(authHeader('admin'));
  expect(secondReply.statusCode).toBe(201);
  expect(secondReply.body.data.messages).toHaveLength(3);
  expect(secondReply.body.data.messages[2].content).toBe('It should arrive tomorrow.');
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
