const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const { getRegionForXp } = require('../config/constants');
const { ConflictError, UnauthorizedError } = require('../utils/errors');

const signToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const formatAuthUser = (user) => {
  const profile = user.profile || null;
  const avgRarity =
    profile && profile.totalCorrect > 0
      ? Math.round((profile.totalRaritySum / profile.totalCorrect) * 10) / 10
      : 0;

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
    profile: profile
      ? {
          ...profile,
          averageRarity: avgRarity,
          region: getRegionForXp(profile.xp),
        }
      : null,
  };
};

const register = async ({ username, email, password, displayName }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const cleanUsername = username.trim();

  const existingEmail = await userRepository.findByEmail(normalizedEmail);
  if (existingEmail) {
    throw new ConflictError('An account with this email already exists.', 'EMAIL_TAKEN');
  }

  const existingUsername = await userRepository.findByUsername(cleanUsername);
  if (existingUsername) {
    throw new ConflictError('That explorer callsign is already taken.', 'USERNAME_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await userRepository.createUserWithProfile({
    email: normalizedEmail,
    username: cleanUsername,
    passwordHash,
    displayName: displayName || cleanUsername,
  });

  const token = signToken(user);
  return { user: formatAuthUser(user), token };
};

const login = async ({ email, password }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await userRepository.findByEmail(normalizedEmail);
  if (!user) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  return { user: formatAuthUser(user), token };
};

const getMe = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new UnauthorizedError('User not found', 'USER_NOT_FOUND');
  }
  return formatAuthUser(user);
};

module.exports = {
  signToken,
  formatAuthUser,
  register,
  login,
  getMe,
};

