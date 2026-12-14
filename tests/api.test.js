// Automated API tests (functional, validation and security).
// Needs a test database: set DATABASE_URL in .env (tables are created automatically).
// Run with: npm test
process.env.NODE_ENV = 'test';
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/db');

const unique = Date.now();
const userA = { name: 'Test User A', email: `a${unique}@test.com`, password: 'Password123' };
const userB = { name: 'Test User B', email: `b${unique}@test.com`, password: 'Password123' };
let tokenA;
let tokenB;
let categoryId;
let transactionId;

before(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8'));
});

after(async () => {
  await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [userA.email, userB.email]);
  await pool.end();
});

test('register creates a user and returns a token (201)', async () => {
  const res = await request(app).post('/api/auth/register').send(userA);
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.password_hash, undefined, 'hash must never be returned');
  tokenA = res.body.token;
  tokenB = (await request(app).post('/api/auth/register').send(userB)).body.token;
});

test('password is stored as a bcrypt hash, not plain text', async () => {
  const r = await pool.query('SELECT password_hash FROM users WHERE email = $1', [userA.email]);
  assert.notEqual(r.rows[0].password_hash, userA.password);
  assert.match(r.rows[0].password_hash, /^\$2[aby]\$12\$/);
});

test('duplicate email is rejected (409)', async () => {
  const res = await request(app).post('/api/auth/register').send(userA);
  assert.equal(res.status, 409);
});

test('weak password and invalid email are rejected (400)', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: 'X Y', email: 'not-an-email', password: '123' });
  assert.equal(res.status, 400);
  assert.ok(res.body.details.length >= 2);
});

test('login with wrong password fails (401)', async () => {
  const res = await request(app).post('/api/auth/login')
    .send({ email: userA.email, password: 'WrongPass1' });
  assert.equal(res.status, 401);
});

test('login with correct password succeeds (200)', async () => {
  const res = await request(app).post('/api/auth/login')
    .send({ email: userA.email, password: userA.password });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
});

test('protected route without token returns 401', async () => {
  const res = await request(app).get('/api/transactions');
  assert.equal(res.status, 401);
});

test('protected route with a forged token returns 401', async () => {
  const res = await request(app).get('/api/transactions')
    .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MX0.fake');
  assert.equal(res.status, 401);
});

test('new user gets default categories', async () => {
  const res = await request(app).get('/api/categories').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.categories.length, 6);
});

test('create category (201)', async () => {
  const res = await request(app).post('/api/categories')
    .set('Authorization', `Bearer ${tokenA}`).send({ name: 'Books', type: 'expense' });
  assert.equal(res.status, 201);
  categoryId = res.body.category.id;
});

test('create transaction (201)', async () => {
  const res = await request(app).post('/api/transactions')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ category_id: categoryId, amount: 25.5, date: '2026-12-01', description: 'Textbook' });
  assert.equal(res.status, 201);
  transactionId = res.body.transaction.id;
});

test('negative amount is rejected (400)', async () => {
  const res = await request(app).post('/api/transactions')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ category_id: categoryId, amount: -5, date: '2026-12-01' });
  assert.equal(res.status, 400);
});

test('update transaction (200)', async () => {
  const res = await request(app).put(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ category_id: categoryId, amount: 30, date: '2026-12-02', description: 'Textbook (updated)' });
  assert.equal(res.status, 200);
  assert.equal(res.body.transaction.amount, 30);
});

test('summary returns correct totals', async () => {
  const res = await request(app).get('/api/transactions/summary').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.expense, 30);
  assert.equal(res.body.balance, -30);
});

test('user B cannot read or delete user A data (404)', async () => {
  const read = await request(app).get(`/api/transactions/${transactionId}`).set('Authorization', `Bearer ${tokenB}`);
  assert.equal(read.status, 404);
  const del = await request(app).delete(`/api/transactions/${transactionId}`).set('Authorization', `Bearer ${tokenB}`);
  assert.equal(del.status, 404);
});

test('user B cannot use user A category (400)', async () => {
  const res = await request(app).post('/api/transactions')
    .set('Authorization', `Bearer ${tokenB}`)
    .send({ category_id: categoryId, amount: 10, date: '2026-12-01' });
  assert.equal(res.status, 400);
});

test('SQL injection in search is treated as plain text', async () => {
  const res = await request(app).get("/api/transactions?search=' OR 1=1 --")
    .set('Authorization', `Bearer ${tokenB}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.transactions.length, 0);
});

test('category with transactions cannot be deleted (409)', async () => {
  const res = await request(app).delete(`/api/categories/${categoryId}`).set('Authorization', `Bearer ${tokenA}`);
  assert.equal(res.status, 409);
});

test('delete transaction (204) then category (204)', async () => {
  const t = await request(app).delete(`/api/transactions/${transactionId}`).set('Authorization', `Bearer ${tokenA}`);
  assert.equal(t.status, 204);
  const c = await request(app).delete(`/api/categories/${categoryId}`).set('Authorization', `Bearer ${tokenA}`);
  assert.equal(c.status, 204);
});

test('security headers are set by helmet', async () => {
  const res = await request(app).get('/api/health');
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('request body larger than 10kb is rejected (413)', async () => {
  const res = await request(app).post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ email: 'a@b.com', password: 'x'.repeat(20000) }));
  assert.equal(res.status, 413);
});
