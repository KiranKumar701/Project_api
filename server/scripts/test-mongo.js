const assert = require('assert');
const { MongoClient, ObjectId } = require('mongodb');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const memoryServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });

  process.env.MONGODB_URI = memoryServer.getUri('mploychek-test');
  process.env.MONGODB_DB = 'mploychek-test';

  const store = require('../src/store');
  await store.initializeStore();

  const loginResult = await store.loginUser({
    userId: 'mongo-admin',
    password: 'secret123',
    role: 'Admin',
    delayMs: 0,
  });

  assert.strictEqual(loginResult.user.userId, 'mongo-admin');
  assert.strictEqual(loginResult.user.role, 'Admin');

  const profile = await store.getProfile('mongo-admin', 0);
  assert.strictEqual(profile.user.userId, 'mongo-admin');
  assert.ok(profile.recordCount >= 3);

  const records = await store.getRecords({
    userId: 'mongo-admin',
    role: 'Admin',
    delayMs: 0,
  });
  assert.ok(records.length >= 3);

  const createdUser = await store.createAdminUser({
    userId: 'mongo-user',
    password: 'user123',
    role: 'General User',
    fullName: 'Mongo User',
    email: 'mongo.user@example.com',
    department: 'Support',
    status: 'Active',
  });
  assert.strictEqual(createdUser.userId, 'mongo-user');

  const updatedUser = await store.updateAdminUser('mongo-user', {
    fullName: 'Mongo User Updated',
    department: 'Ops',
  });
  assert.strictEqual(updatedUser.fullName, 'Mongo User Updated');
  assert.strictEqual(updatedUser.department, 'Ops');

  const usersBeforeDelete = await store.listUsers(0);
  assert.ok(usersBeforeDelete.some((user) => user.userId === 'mongo-user'));

  await store.deleteAdminUser('mongo-user');

  const usersAfterDelete = await store.listUsers(0);
  assert.ok(!usersAfterDelete.some((user) => user.userId === 'mongo-user'));

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const database = client.db(process.env.MONGODB_DB);
  const usersCollection = database.collection('users');
  const recordsCollection = database.collection('records');

  const mongoUser = await usersCollection.findOne({ userId: 'mongo-admin' });
  assert.ok(mongoUser);

  const mongoRecordCount = await recordsCollection.countDocuments({ ownerUserId: 'mongo-admin' });
  assert.ok(mongoRecordCount >= 3);

  await client.close();
  await memoryServer.stop();

  console.log('MongoDB integration test passed.');
}

main().catch(async (error) => {
  console.error('MongoDB integration test failed.');
  console.error(error);
  process.exitCode = 1;
});