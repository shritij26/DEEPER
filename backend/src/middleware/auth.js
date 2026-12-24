const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.deeper_token) {
    return req.cookies.deeper_token;
  }
  return null;
};

const verifyJwt = (token) => {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch {
    throw new UnauthorizedError('Invalid or expired session token', 'INVALID_TOKEN');
  }
};

const authenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new UnauthorizedError('Authentication required', 'TOKEN_MISSING');
    }
    const payload = verifyJwt(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
        profile: true,
      },
    });
    if (!user) {
      throw new UnauthorizedError('User account no longer exists', 'USER_NOT_FOUND');
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

const optionalAuth = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, username: true, role: true, profile: true },
    });
    if (user) req.user = user;
  } catch {
    // ignore invalid optional token
  }
  next();
};

const requireAdmin = (req, _res, next) => {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication required'));
  }
  if (req.user.role !== 'ADMIN') {
    return next(new ForbiddenError('Administrator privileges required', 'ADMIN_REQUIRED'));
  }
  return next();
};

module.exports = {
  extractToken,
  verifyJwt,
  authenticate,
  optionalAuth,
  requireAdmin,
};

