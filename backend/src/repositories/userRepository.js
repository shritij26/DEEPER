const prisma = require('../config/prisma');

const publicUserSelect = {
  id: true,
  username: true,
  role: true,
  createdAt: true,
  profile: true,
};

const findByEmail = (email) =>
  prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { profile: true },
  });

const findByUsername = (username) =>
  prisma.user.findUnique({
    where: { username },
    select: publicUserSelect,
  });

const findById = (id) =>
  prisma.user.findUnique({
    where: { id },
    select: { ...publicUserSelect, email: true },
  });

const createUserWithProfile = ({ email, username, passwordHash, displayName }) =>
  prisma.user.create({
    data: {
      email: email.toLowerCase(),
      username,
      passwordHash,
      role: 'USER',
      profile: {
        create: {
          displayName: displayName || username,
          avatarId: 'orbit-violet',
        },
      },
    },
    select: { ...publicUserSelect, email: true },
  });

module.exports = {
  publicUserSelect,
  findByEmail,
  findByUsername,
  findById,
  createUserWithProfile,
};

