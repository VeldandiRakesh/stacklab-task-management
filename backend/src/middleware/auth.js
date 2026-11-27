const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');

// In-memory token revocation list for explicit logout support (stateless JWT + revocation check)
const revokedTokens = new Map();

const cleanupRevokedTokens = () => {
  const now = Date.now();
  for (const [token, expMs] of revokedTokens.entries()) {
    if (expMs <= now) {
      revokedTokens.delete(token);
    }
  }
};

const revokeToken = (token) => {
  cleanupRevokedTokens();
  const decoded = jwt.decode(token);
  const expMs = decoded && decoded.exp ? decoded.exp * 1000 : Date.now() + 24 * 60 * 60 * 1000;
  revokedTokens.set(token, expMs);
};

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    if (revokedTokens.has(token)) {
      return next(new AppError('Session has been logged out', 401, 'TOKEN_REVOKED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      return next(new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN'));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return next(new AppError('User account no longer exists', 401, 'UNAUTHORIZED'));
    }

    if (!user.isActive) {
      return next(new AppError('User account has been deactivated', 403, 'ACCOUNT_DEACTIVATED'));
    }

    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  authenticate,
  revokeToken,
};
