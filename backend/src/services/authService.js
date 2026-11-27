const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { recordActivity } = require('./activityLogService');

const SALT_ROUNDS = 10;

const sanitizeUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const signToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

const register = async ({ fullName, email, password }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  // Public registration always creates an EMPLOYEE account (privilege escalation prevention)
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName,
        email,
        password: hashedPassword,
        role: 'EMPLOYEE',
        isActive: true,
      },
    });

    await recordActivity({
      userId: created.id,
      action: 'USER_REGISTERED',
      description: `${created.fullName} registered a new account`,
      metadata: { email: created.email, role: created.role },
      tx,
    });

    return created;
  });

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
};

const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DEACTIVATED');
  }

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  await recordActivity({
    userId: user.id,
    action: 'USER_LOGIN',
    description: `${user.fullName} logged into the system`,
    metadata: { role: user.role },
  });

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
};

const updateProfile = async (userId, { fullName }) => {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { fullName },
  });

  await recordActivity({
    userId,
    action: 'PROFILE_UPDATED',
    description: `${updated.fullName} updated their profile`,
  });

  return sanitizeUser(updated);
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword },
  });

  await recordActivity({
    userId,
    action: 'PASSWORD_CHANGED',
    description: `${user.fullName} changed their password`,
  });
};

module.exports = {
  register,
  login,
  updateProfile,
  changePassword,
  sanitizeUser,
};
