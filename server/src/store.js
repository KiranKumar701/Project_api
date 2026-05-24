const { randomUUID } = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { MongoClient } = require('mongodb');

const dbPath = path.join(__dirname, '..', 'data', 'db.json');
const seedPassword = 'password123';

let backendPromise;
let activeBackend;
let mongoClient;

function createUser({ userId, password, role, fullName, email, department, status }) {
  return {
    id: randomUUID(),
    userId,
    password,
    role,
    fullName,
    email,
    department,
    status,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
  };
}

function createRecordsForUser(user) {
  const base = user.role === 'Admin'
    ? [
        ['ADM-101', 'Provision requests', 'Pending access provisioning requests that need approval.', 'Admin', 'Queued'],
        ['ADM-102', 'Release gate review', 'Release readiness checklist with live sign-off tracking.', 'Admin', 'In Review'],
        ['ADM-103', 'Security posture', 'Security posture overview for the current sprint.', 'Admin', 'Good'],
      ]
    : [
        ['USR-201', 'Onboarding checklist', 'Steps to complete your new workspace onboarding.', 'General User', 'Open'],
        ['USR-202', 'Support request queue', 'Your recent support tickets and response progress.', 'General User', 'Waiting'],
        ['USR-203', 'Benefits enrollment', 'A record visible to general users with personal tasks.', 'General User', 'Active'],
      ];

  return base.map(([recordCode, title, summary, accessLevel, status]) => ({
    id: randomUUID(),
    recordCode,
    title,
    summary,
    accessLevel,
    ownerUserId: user.userId,
    status,
    updatedAt: new Date().toISOString(),
  }));
}

function publicUser(user) {
  if (!user) {
    return user;
  }

  const { password, ...rest } = user;
  return rest;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeUserId(value) {
  return String(value).trim().toLowerCase();
}

function filterVisibleRecords(records, role, userId) {
  if (role === 'Admin') {
    return records.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return records.filter((record) => record.accessLevel === 'General User' || record.ownerUserId === userId);
}

function initialDb() {
  const admin = createUser({
    userId: 'admin01',
    password: 'admin123',
    role: 'Admin',
    fullName: 'Avery Black',
    email: 'avery.black@example.com',
    department: 'Operations',
    status: 'Active',
  });

  const general = createUser({
    userId: 'user01',
    password: 'user123',
    role: 'General User',
    fullName: 'Jordan Reed',
    email: 'jordan.reed@example.com',
    department: 'Customer Care',
    status: 'Active',
  });

  return {
    users: [admin, general],
    records: [
      ...createRecordsForUser(admin),
      ...createRecordsForUser(general),
      {
        id: randomUUID(),
        recordCode: 'ADM-900',
        title: 'Platform audit trail',
        summary: 'High-level audit snapshot visible only to Admin users.',
        accessLevel: 'Admin',
        ownerUserId: admin.userId,
        status: 'Healthy',
        updatedAt: new Date().toISOString(),
      },
    ],
    sessions: [],
  };
}

async function ensureFileDb() {
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  try {
    await fs.access(dbPath);
  } catch {
    await fs.writeFile(dbPath, JSON.stringify(initialDb(), null, 2), 'utf8');
  }
}

async function readFileDb() {
  await ensureFileDb();
  const raw = await fs.readFile(dbPath, 'utf8');
  return JSON.parse(raw);
}

async function writeFileDb(db) {
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8');
}

async function initFileBackend() {
  await ensureFileDb();
  return {
    mode: 'file',
    async loginUser(payload) {
      await delay(payload.delayMs);
      const db = await readFileDb();
      const existing = db.users.find((item) => normalizeUserId(item.userId) === normalizeUserId(payload.userId));

      let user = existing;
      let message = 'Welcome back';

      if (user) {
        if (user.password !== payload.password) {
          const error = new Error('Invalid password for the supplied user ID.');
          error.status = 401;
          throw error;
        }

        if (user.role !== payload.role) {
          const error = new Error('The selected role does not match the stored user role.');
          error.status = 403;
          throw error;
        }

        user.lastLoginAt = new Date().toISOString();
        message = 'Authenticated existing user';
      } else {
        const profile = createUser({
          userId: payload.userId,
          password: payload.password,
          role: payload.role,
          fullName: `${payload.userId} ${payload.role === 'Admin' ? 'Admin' : 'User'}`,
          email: `${payload.userId.toLowerCase()}@example.com`,
          department: payload.role === 'Admin' ? 'Operations' : 'Service Desk',
          status: 'Active',
        });

        db.users.push(profile);
        db.records.push(...createRecordsForUser(profile));
        user = profile;
        message = 'Created a new user and authenticated it';
      }

      db.sessions.push({ id: randomUUID(), userId: user.userId, loginAt: new Date().toISOString() });
      await writeFileDb(db);

      return {
        token: randomUUID(),
        user: publicUser(user),
        message,
        delayMs: Number(payload.delayMs) || 0,
      };
    },
    async getProfile(userId, delayMs) {
      await delay(delayMs);
      const db = await readFileDb();
      const user = db.users.find((item) => normalizeUserId(item.userId) === normalizeUserId(userId));

      if (!user) {
        const error = new Error('User profile not found.');
        error.status = 404;
        throw error;
      }

      const records = db.records.filter((record) => normalizeUserId(record.ownerUserId) === normalizeUserId(user.userId));
      const visibleRecords = filterVisibleRecords(records, user.role, user.userId);

      return {
        user: publicUser(user),
        recordCount: records.length,
        visibleRecordCount: visibleRecords.length,
        lastLoginAt: user.lastLoginAt,
      };
    },
    async getRecords({ userId, role, delayMs }) {
      await delay(delayMs);
      const db = await readFileDb();
      const user = db.users.find((item) => normalizeUserId(item.userId) === normalizeUserId(userId));

      if (!user) {
        const error = new Error('User not found.');
        error.status = 404;
        throw error;
      }

      const records = db.records.filter((record) => normalizeUserId(record.ownerUserId) === normalizeUserId(user.userId));
      return filterVisibleRecords(records, role, user.userId);
    },
    async listUsers(delayMs) {
      await delay(delayMs);
      const db = await readFileDb();
      return db.users.map(publicUser).sort((a, b) => a.userId.localeCompare(b.userId));
    },
    async createAdminUser(payload) {
      const db = await readFileDb();
      const existing = db.users.find((item) => normalizeUserId(item.userId) === normalizeUserId(payload.userId));

      if (existing) {
        const error = new Error('A user with this ID already exists.');
        error.status = 409;
        throw error;
      }

      const user = createUser({
        userId: payload.userId,
        password: payload.password || seedPassword,
        role: payload.role,
        fullName: payload.fullName,
        email: payload.email,
        department: payload.department,
        status: payload.status || 'Active',
      });

      db.users.push(user);
      db.records.push(...createRecordsForUser(user));
      await writeFileDb(db);
      return publicUser(user);
    },
    async updateAdminUser(userId, payload) {
      const db = await readFileDb();
      const user = db.users.find((item) => normalizeUserId(item.userId) === normalizeUserId(userId));

      if (!user) {
        const error = new Error('User to update was not found.');
        error.status = 404;
        throw error;
      }

      if (payload.fullName !== undefined) user.fullName = payload.fullName;
      if (payload.email !== undefined) user.email = payload.email;
      if (payload.department !== undefined) user.department = payload.department;
      if (payload.role !== undefined) user.role = payload.role;
      if (payload.status !== undefined) user.status = payload.status;
      if (payload.password) user.password = payload.password;

      await writeFileDb(db);
      return publicUser(user);
    },
    async deleteAdminUser(userId) {
      const db = await readFileDb();
      const index = db.users.findIndex((item) => normalizeUserId(item.userId) === normalizeUserId(userId));

      if (index === -1) {
        const error = new Error('User to delete was not found.');
        error.status = 404;
        throw error;
      }

      const [removed] = db.users.splice(index, 1);
      db.records = db.records.filter((record) => normalizeUserId(record.ownerUserId) !== normalizeUserId(removed.userId));
      await writeFileDb(db);
    },
  };
}

async function initMongoBackend() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mploychek';
  const databaseName = process.env.MONGODB_DB;

  const client = new MongoClient(mongoUri, {
    serverSelectionTimeoutMS: 2500,
  });

  await client.connect();
  mongoClient = client;

  const database = databaseName ? client.db(databaseName) : client.db();
  const users = database.collection('users');
  const records = database.collection('records');
  const sessions = database.collection('sessions');

  if ((await users.countDocuments()) === 0) {
    const seed = initialDb();
    await users.insertMany(seed.users);
    if (seed.records.length > 0) {
      await records.insertMany(seed.records);
    }

    if (seed.sessions.length > 0) {
      await sessions.insertMany(seed.sessions);
    }
  }

  return {
    mode: 'mongo',
    async loginUser(payload) {
      await delay(payload.delayMs);
      const existing = await users.findOne({ userId: new RegExp(`^${escapeRegex(payload.userId)}$`, 'i') });

      let user = existing;
      let message = 'Welcome back';

      if (user) {
        if (user.password !== payload.password) {
          const error = new Error('Invalid password for the supplied user ID.');
          error.status = 401;
          throw error;
        }

        if (user.role !== payload.role) {
          const error = new Error('The selected role does not match the stored user role.');
          error.status = 403;
          throw error;
        }

        user = { ...user, lastLoginAt: new Date().toISOString() };
        await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: user.lastLoginAt } });
        message = 'Authenticated existing user';
      } else {
        user = createUser({
          userId: payload.userId,
          password: payload.password,
          role: payload.role,
          fullName: `${payload.userId} ${payload.role === 'Admin' ? 'Admin' : 'User'}`,
          email: `${payload.userId.toLowerCase()}@example.com`,
          department: payload.role === 'Admin' ? 'Operations' : 'Service Desk',
          status: 'Active',
        });

        await users.insertOne(user);
        await records.insertMany(createRecordsForUser(user));
        message = 'Created a new user and authenticated it';
      }

      await sessions.insertOne({ id: randomUUID(), userId: user.userId, loginAt: new Date().toISOString() });

      return {
        token: randomUUID(),
        user: publicUser(user),
        message,
        delayMs: Number(payload.delayMs) || 0,
      };
    },
    async getProfile(userId, delayMs) {
      await delay(delayMs);
      const user = await users.findOne({ userId: new RegExp(`^${escapeRegex(userId)}$`, 'i') });

      if (!user) {
        const error = new Error('User profile not found.');
        error.status = 404;
        throw error;
      }

      const userRecords = await records
        .find({ ownerUserId: new RegExp(`^${escapeRegex(user.userId)}$`, 'i') })
        .sort({ updatedAt: -1 })
        .toArray();
      const visibleRecords = filterVisibleRecords(userRecords, user.role, user.userId);

      return {
        user: publicUser(user),
        recordCount: userRecords.length,
        visibleRecordCount: visibleRecords.length,
        lastLoginAt: user.lastLoginAt,
      };
    },
    async getRecords({ userId, role, delayMs }) {
      await delay(delayMs);
      const user = await users.findOne({ userId: new RegExp(`^${escapeRegex(userId)}$`, 'i') });

      if (!user) {
        const error = new Error('User not found.');
        error.status = 404;
        throw error;
      }

      const userRecords = await records
        .find({ ownerUserId: new RegExp(`^${escapeRegex(user.userId)}$`, 'i') })
        .toArray();
      return filterVisibleRecords(userRecords, role, user.userId);
    },
    async listUsers(delayMs) {
      await delay(delayMs);
      const documents = await users.find({}).sort({ userId: 1 }).toArray();
      return documents.map(publicUser);
    },
    async createAdminUser(payload) {
      const existing = await users.findOne({ userId: new RegExp(`^${escapeRegex(payload.userId)}$`, 'i') });

      if (existing) {
        const error = new Error('A user with this ID already exists.');
        error.status = 409;
        throw error;
      }

      const user = createUser({
        userId: payload.userId,
        password: payload.password || seedPassword,
        role: payload.role,
        fullName: payload.fullName,
        email: payload.email,
        department: payload.department,
        status: payload.status || 'Active',
      });

      await users.insertOne(user);
      await records.insertMany(createRecordsForUser(user));
      return publicUser(user);
    },
    async updateAdminUser(userId, payload) {
      const existing = await users.findOne({ userId: new RegExp(`^${escapeRegex(userId)}$`, 'i') });

      if (!existing) {
        const error = new Error('User to update was not found.');
        error.status = 404;
        throw error;
      }

      const updates = {};
      if (payload.fullName !== undefined) updates.fullName = payload.fullName;
      if (payload.email !== undefined) updates.email = payload.email;
      if (payload.department !== undefined) updates.department = payload.department;
      if (payload.role !== undefined) updates.role = payload.role;
      if (payload.status !== undefined) updates.status = payload.status;
      if (payload.password) updates.password = payload.password;

      await users.updateOne({ _id: existing._id }, { $set: updates });
      const updated = await users.findOne({ _id: existing._id });
      return publicUser(updated);
    },
    async deleteAdminUser(userId) {
      const existing = await users.findOne({ userId: new RegExp(`^${escapeRegex(userId)}$`, 'i') });

      if (!existing) {
        const error = new Error('User to delete was not found.');
        error.status = 404;
        throw error;
      }

      await users.deleteOne({ _id: existing._id });
      await records.deleteMany({ ownerUserId: new RegExp(`^${escapeRegex(existing.userId)}$`, 'i') });
    },
  };
}

async function initializeStore() {
  if (backendPromise) {
    return backendPromise;
  }

  backendPromise = (async () => {
    activeBackend = await initMongoBackend();
    console.log('Storage backend initialized: MongoDB');
    return activeBackend;
  })();

  return backendPromise;
}

async function getBackend() {
  if (activeBackend) {
    return activeBackend;
  }

  return initializeStore();
}

async function loginUser(payload) {
  const backend = await getBackend();
  return backend.loginUser(payload);
}

async function getProfile(userId, delayMs) {
  const backend = await getBackend();
  return backend.getProfile(userId, delayMs);
}

async function getRecords(payload) {
  const backend = await getBackend();
  return backend.getRecords(payload);
}

async function listUsers(delayMs) {
  const backend = await getBackend();
  return backend.listUsers(delayMs);
}

async function createAdminUser(payload) {
  const backend = await getBackend();
  return backend.createAdminUser(payload);
}

async function updateAdminUser(userId, payload) {
  const backend = await getBackend();
  return backend.updateAdminUser(userId, payload);
}

async function deleteAdminUser(userId) {
  const backend = await getBackend();
  return backend.deleteAdminUser(userId);
}

module.exports = {
  createAdminUser,
  deleteAdminUser,
  getProfile,
  getRecords,
  initializeStore,
  listUsers,
  loginUser,
  updateAdminUser,
};