const request = require('supertest');

jest.mock('../../database/models/User', () => {
  const users = [];
  return {
    findOne: async (query) => users.find((user) => user.email === query.email) || null,
    findById: async (id) => users.find((user) => user.id === id) || null,
    create: async (data) => {
      const user = { id: `u-${users.length + 1}`, _id: `u-${users.length + 1}`, ...data, comparePassword: async (password) => password === 'secret123' };
      users.push(user);
      return user;
    },
  };
});

const app = require('../src/app');

test('rejects password shorter than six characters', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Test User', email: 'test@example.com', password: '123', role: 'user' });
  expect(response.statusCode).toBe(400);
});

test('creates a user account and returns a token', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Test User', email: 'test@example.com', password: 'secret123', role: 'user' });
  expect(response.statusCode).toBe(201);
  expect(response.body.token).toBeTruthy();
  expect(response.body.data.role).toBe('user');
});

test('requires admin signup code', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Admin', email: 'admin@example.com', password: 'secret123', role: 'admin', adminCode: 'wrong' });
  expect(response.statusCode).toBe(403);
});
