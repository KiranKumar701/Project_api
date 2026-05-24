const cors = require('cors');
const dotenv = require('dotenv');
const express = require('express');
const morgan = require('morgan');
const {
  initializeStore,
  createAdminUser,
  deleteAdminUser,
  getProfile,
  getRecords,
  listUsers,
  loginUser,
  updateAdminUser,
} = require('./store');

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

const asyncHandler = (handler) => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};

const readDelay = (request) => Number(request.query.delayMs ?? request.body?.delayMs ?? 0);

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok', service: 'mploychek-api', timestamp: new Date().toISOString() });
});

app.post(
  '/api/auth/login',
  asyncHandler(async (request, response) => {
    const { userId, password, role, delayMs } = request.body;

    if (!userId || !password || !role) {
      return response.status(400).json({ message: 'userId, password, and role are required.' });
    }

    const result = await loginUser({ userId, password, role, delayMs });
    response.json(result);
  }),
);

app.get(
  '/api/users/:userId/profile',
  asyncHandler(async (request, response) => {
    const profile = await getProfile(request.params.userId, readDelay(request));
    response.json(profile);
  }),
);

app.get(
  '/api/records',
  asyncHandler(async (request, response) => {
    const { userId, role } = request.query;

    if (!userId || !role) {
      return response.status(400).json({ message: 'userId and role query parameters are required.' });
    }

    const records = await getRecords({ userId, role, delayMs: readDelay(request) });
    response.json(records);
  }),
);

app.get(
  '/api/admin/users',
  asyncHandler(async (request, response) => {
    const users = await listUsers(readDelay(request));
    response.json(users);
  }),
);

app.post(
  '/api/admin/users',
  asyncHandler(async (request, response) => {
    const { userId, password, role, fullName, email, department, status } = request.body;

    if (!userId || !role || !fullName || !email || !department) {
      return response.status(400).json({ message: 'userId, role, fullName, email, and department are required.' });
    }

    const user = await createAdminUser({ userId, password, role, fullName, email, department, status });
    response.status(201).json(user);
  }),
);

app.patch(
  '/api/admin/users/:userId',
  asyncHandler(async (request, response) => {
    const user = await updateAdminUser(request.params.userId, request.body);
    response.json(user);
  }),
);

app.delete(
  '/api/admin/users/:userId',
  asyncHandler(async (request, response) => {
    await deleteAdminUser(request.params.userId);
    response.status(204).send();
  }),
);

app.use((error, request, response, next) => {
  const status = error.status || 500;
  response.status(status).json({
    message: error.message || 'Unexpected server error.',
  });
});

initializeStore()
  .then(() => {
    app.listen(port, () => {
      console.log(`MployChek API listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize storage backend.', error);
    process.exitCode = 1;
  });