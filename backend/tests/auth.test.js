const request = require('supertest');

jest.mock('../../database/models/User', () => {
  const users = [];
  const findUser = (criteria) => users.find((user) => Object.entries(criteria).every(([key, value]) => user[key] === value)) || null;
  const query = (user) => ({
    select: async () => user,
    then: (resolve, reject) => Promise.resolve(user).then(resolve, reject),
  });

  return {
    __clear: () => users.splice(0),
    findOne: (criteria) => query(findUser(criteria)),
    find: async () => users.map(({ email }) => ({ email })),
    findById: (id) => query(users.find((user) => user.id === id) || null),
    findByIdAndDelete: async (id) => {
      const index = users.findIndex((user) => user.id === id);
      return index < 0 ? null : users.splice(index, 1)[0];
    },
    countDocuments: async (criteria) => users.filter((user) => user.role === criteria.role).length,
    create: async (data) => {
      const user = {
        id: `u-${users.length + 1}`,
        _id: `u-${users.length + 1}`,
        ...data,
        comparePassword: async (password) => password === 'Secret123!',
        save: async function save() { return this; },
      };
      users.push(user);
      return user;
    },
  };
});

jest.mock('../../database/models/Complaint', () => ({
  updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
}));

const app = require('../src/app');
const User = require('../../database/models/User');
const Complaint = require('../../database/models/Complaint');

beforeEach(() => {
  User.__clear();
  Complaint.updateMany.mockClear();
});

test('rejects passwords that do not meet signup requirements', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Test User', email: 'test@example.com', password: '123', role: 'user' });
  expect(response.statusCode).toBe(400);
});

test('creates a user account and signs it in immediately', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Test User', email: 'test@example.com', password: 'Secret123!', role: 'user' });
  expect(response.statusCode).toBe(201);
  expect(response.body.token).toBeTruthy();
  expect(response.body.data.role).toBe('user');

  const login = await request(app).post('/api/auth/user/login').send({ email: 'test@example.com', password: 'Secret123!' });
  expect(login.statusCode).toBe(200);
  expect(login.body.token).toBeTruthy();

  const adminPortal = await request(app).post('/api/auth/admin/login').send({ email: 'test@example.com', password: 'Secret123!' });
  expect(adminPortal.statusCode).toBe(403);
});

test('allows an admin to sign in only through the admin login endpoint', async () => {
  await User.create({
    name: 'Admin',
    email: 'admin@example.com',
    password: 'Secret123!',
    role: 'admin',
  });

  const userPortal = await request(app).post('/api/auth/user/login').send({ email: 'admin@example.com', password: 'Secret123!' });
  expect(userPortal.statusCode).toBe(403);

  const adminPortal = await request(app).post('/api/auth/admin/login').send({ email: 'admin@example.com', password: 'Secret123!' });
  expect(adminPortal.statusCode).toBe(200);
  expect(adminPortal.body.data.role).toBe('admin');
});

test('exposes registered email addresses only to authenticated administrators', async () => {
  await User.create({
    name: 'User',
    email: 'user@example.com',
    password: 'Secret123!',
    role: 'user',
  });
  await User.create({
    name: 'Admin',
    email: 'admin@example.com',
    password: 'Secret123!',
    role: 'admin',
  });

  const anonymousResponse = await request(app).get('/api/auth/registered-emails');
  expect(anonymousResponse.statusCode).toBe(401);

  const userLogin = await request(app).post('/api/auth/user/login').send({
    email: 'user@example.com',
    password: 'Secret123!',
  });
  const userResponse = await request(app)
    .get('/api/auth/registered-emails')
    .set('Authorization', `Bearer ${userLogin.body.token}`);
  expect(userResponse.statusCode).toBe(403);

  const adminLogin = await request(app).post('/api/auth/admin/login').send({
    email: 'admin@example.com',
    password: 'Secret123!',
  });
  const adminResponse = await request(app)
    .get('/api/auth/registered-emails')
    .set('Authorization', `Bearer ${adminLogin.body.token}`);
  expect(adminResponse.statusCode).toBe(200);
  expect(adminResponse.body.data).toEqual(['user@example.com', 'admin@example.com']);
});

test('allows an authenticated user to update their profile', async () => {
  const signup = await request(app).post('/api/auth/signup').send({
    name: 'Test User',
    email: 'test@example.com',
    password: 'Secret123!',
  });
  const response = await request(app)
    .patch('/api/auth/me')
    .set('Authorization', `Bearer ${signup.body.token}`)
    .send({
      name: 'Updated User',
      email: 'updated@example.com',
      phone: '+1 555 123 4567',
      address: '123 Main Street',
    });

  expect(response.statusCode).toBe(200);
  expect(response.body.data).toMatchObject({
    name: 'Updated User',
    email: 'updated@example.com',
    phone: '+1 555 123 4567',
    address: '123 Main Street',
  });
  expect(response.body.token).toBeTruthy();
});

test('requires the current password and validates a new password', async () => {
  const signup = await request(app).post('/api/auth/signup').send({
    name: 'Test User',
    email: 'test@example.com',
    password: 'Secret123!',
  });
  const response = await request(app)
    .patch('/api/auth/me/password')
    .set('Authorization', `Bearer ${signup.body.token}`)
    .send({ currentPassword: 'Secret123!', newPassword: 'Weak' });

  expect(response.statusCode).toBe(400);

  const updated = await request(app)
    .patch('/api/auth/me/password')
    .set('Authorization', `Bearer ${signup.body.token}`)
    .send({ currentPassword: 'Secret123!', newPassword: 'Other456!' });
  expect(updated.statusCode).toBe(200);
  expect(updated.body.token).toBeTruthy();
});

test('anonymizes submitted complaints when deleting an account', async () => {
  const signup = await request(app).post('/api/auth/signup').send({
    name: 'Test User',
    email: 'test@example.com',
    password: 'Secret123!',
  });
  const response = await request(app)
    .delete('/api/auth/me')
    .set('Authorization', `Bearer ${signup.body.token}`)
    .send({ currentPassword: 'Secret123!' });

  expect(response.statusCode).toBe(200);
  expect(Complaint.updateMany).toHaveBeenCalledWith(
    { user: 'u-1' },
    { $set: { user: null, name: 'Deleted user', email: 'deleted@account.invalid' } },
  );
  expect(await User.findById('u-1')).toBeNull();
});

test('prevents deletion of the last administrator account', async () => {
  const admin = await User.create({
    name: 'Admin',
    email: 'admin@example.com',
    password: 'Secret123!',
    role: 'admin',
  });
  const login = await request(app).post('/api/auth/admin/login').send({
    email: 'admin@example.com',
    password: 'Secret123!',
  });
  const response = await request(app)
    .delete('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`)
    .send({ currentPassword: 'Secret123!' });

  expect(response.statusCode).toBe(409);
  expect(await User.findById(admin.id)).toBeTruthy();
  expect(Complaint.updateMany).not.toHaveBeenCalled();
});

test('rejects administrator signup through the public endpoint', async () => {
  const response = await request(app).post('/api/auth/signup').send({ name: 'Admin', email: 'admin@example.com', password: 'StrongPassword123!', role: 'admin' });
  expect(response.statusCode).toBe(403);
  expect(response.body.message).toMatch(/npm run admin:create/);
});

test('allows only an existing admin to create another admin without verification codes', async () => {
  await User.create({
    name: 'Admin',
    email: 'admin@example.com',
    password: 'Secret123!',
    role: 'admin',
  });
  await User.create({
    name: 'User',
    email: 'user@example.com',
    password: 'Secret123!',
    role: 'user',
  });

  const anonymousResponse = await request(app).post('/api/auth/admin/signup').send({
    name: 'New Admin',
    email: 'new-admin@example.com',
    password: 'StrongPassword123!',
  });
  expect(anonymousResponse.statusCode).toBe(401);

  const userLogin = await request(app).post('/api/auth/user/login').send({
    email: 'user@example.com',
    password: 'Secret123!',
  });
  const userResponse = await request(app)
    .post('/api/auth/admin/signup')
    .set('Authorization', `Bearer ${userLogin.body.token}`)
    .send({ name: 'New Admin', email: 'new-admin@example.com', password: 'StrongPassword123!' });
  expect(userResponse.statusCode).toBe(403);

  const adminLogin = await request(app).post('/api/auth/admin/login').send({
    email: 'admin@example.com',
    password: 'Secret123!',
  });
  const adminResponse = await request(app)
    .post('/api/auth/admin/signup')
    .set('Authorization', `Bearer ${adminLogin.body.token}`)
    .send({ name: 'New Admin', email: 'new-admin@example.com', password: 'StrongPassword123!' });
  expect(adminResponse.statusCode).toBe(201);
  expect(adminResponse.body.data).toMatchObject({
    name: 'New Admin',
    email: 'new-admin@example.com',
    role: 'admin',
  });
  expect(adminResponse.body.data.token).toBeUndefined();
});

test('allows one initial admin signup from localhost and disables setup afterward', async () => {
  const setupStatus = await request(app).get('/api/auth/admin/initial-setup');
  expect(setupStatus.statusCode).toBe(200);
  expect(setupStatus.body.available).toBe(true);

  const signup = await request(app).post('/api/auth/admin/initial-setup').send({
    name: 'Initial Admin',
    email: 'initial-admin@example.com',
    password: 'StrongPassword123!',
  });
  expect(signup.statusCode).toBe(201);
  expect(signup.body.token).toBeTruthy();
  expect(signup.body.data.role).toBe('admin');

  const setupAfterSignup = await request(app).get('/api/auth/admin/initial-setup');
  expect(setupAfterSignup.body.available).toBe(false);
  const secondSignup = await request(app).post('/api/auth/admin/initial-setup').send({
    name: 'Second Initial Admin',
    email: 'second-admin@example.com',
    password: 'StrongPassword123!',
  });
  expect(secondSignup.statusCode).toBe(409);
});
