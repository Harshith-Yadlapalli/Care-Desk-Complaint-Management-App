jest.mock('../../database/models/User', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

const User = require('../../database/models/User');
const { createAdminAccount } = require('../src/services/adminBootstrapService');

beforeEach(() => {
  jest.clearAllMocks();
  User.findOne.mockResolvedValue(null);
  User.create.mockImplementation(async (data) => data);
});

test('creates an admin account with a normalized email', async () => {
  await expect(createAdminAccount({
    name: '  Admin User ',
    email: ' ADMIN@example.com ',
    password: 'StrongPassword123!',
  })).resolves.toMatchObject({
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin',
  });
});

test('refuses to create an admin for an existing account', async () => {
  User.findOne.mockResolvedValue({ email: 'admin@example.com' });
  await expect(createAdminAccount({
    name: 'Admin User',
    email: 'admin@example.com',
    password: 'StrongPassword123!',
  })).rejects.toThrow('An account already exists with this email');
  expect(User.create).not.toHaveBeenCalled();
});

test('rejects weak admin passwords', async () => {
  await expect(createAdminAccount({
    name: 'Admin User',
    email: 'admin@example.com',
    password: 'weakpassword',
  })).rejects.toThrow('Password must contain uppercase, lowercase, number, and symbol');
  expect(User.create).not.toHaveBeenCalled();
});
