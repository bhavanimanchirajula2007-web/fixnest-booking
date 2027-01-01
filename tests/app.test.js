const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const testDbPath = path.join('/tmp', `fixnest-test-${process.pid}-${Date.now()}.db`);
process.env.NODE_ENV = 'test';
process.env.DB_PATH = testDbPath;
process.env.SESSION_SECRET = 'test-session-secret';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'AdminPassword123';

const app = require('../app');
const { db } = require('../models/query');

let server;
let baseUrl;

function extractCsrf(html) {
  const m = html.match(/name="_csrf"\s+value="([^"]+)"/);
  assert.ok(m, 'Expected CSRF token in HTML');
  return m[1];
}

class Client {
  constructor() {
    this.cookie = '';
  }

  async get(pathname) {
    const res = await fetch(baseUrl + pathname, {
      redirect: 'manual',
      headers: this.cookie ? { Cookie: this.cookie } : {}
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const text = await res.text();
    return { status: res.status, location: res.headers.get('location'), text };
  }

  async post(pathname, data, { includeCsrf = true, csrfUrl = '/login' } = {}) {
    let payload = { ...data };
    if (includeCsrf) {
      const page = await this.get(csrfUrl);
      payload._csrf = extractCsrf(page.text);
    }
    const res = await fetch(baseUrl + pathname, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...(this.cookie ? { Cookie: this.cookie } : {})
      },
      body: new URLSearchParams(payload)
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const text = await res.text();
    return { status: res.status, location: res.headers.get('location'), text };
  }
}

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(testDbPath + ext)) fs.unlinkSync(testDbPath + ext);
  }
});

test('1. Public pages and health check respond 200 and unknown routes return 404', async () => {
  const c = new Client();
  for (const p of ['/health', '/', '/login', '/register', '/register/provider', '/about', '/contact']) {
    const r = await c.get(p);
    assert.equal(r.status, 200, `${p} should return 200`);
  }
  const r404 = await c.get('/does-not-exist');
  assert.equal(r404.status, 404);
  assert.match(r404.text, /404/);
});

test('2. CSRF protection blocks POST without valid token', async () => {
  const c = new Client();
  const r = await c.post('/login', { email: 'admin@test.local', password: 'AdminPassword123' }, { includeCsrf: false });
  assert.equal(r.status, 403);
  assert.match(r.text, /403/);
});

test('3. Registration, login, profile update, password change, and logout', async () => {
  const c = new Client();
  const bad = await c.post('/register', {
    name: 'Bad',
    email: 'not-an-email',
    phone: '123',
    password: 'short',
    role: 'customer'
  });
  assert.equal(bad.location, '/register');

  const reg = await c.post('/register', {
    name: 'Alice Customer',
    email: 'alice@test.local',
    phone: '9876543210',
    password: 'Password123',
    role: 'customer'
  });
  assert.equal(reg.location, '/login');

  const login = await c.post('/login', { email: 'alice@test.local', password: 'Password123' });
  assert.equal(login.location, '/dashboard');

  const prof = await c.post('/profile', { name: 'Alice Updated', phone: '9876543211' }, { csrfUrl: '/profile' });
  assert.equal(prof.location, '/profile');

  const pwd = await c.post(
    '/password',
    { current: 'Password123', password: 'NewPassword123' },
    { csrfUrl: '/profile' }
  );
  assert.equal(pwd.location, '/profile');

  const out = await c.post('/logout', {}, { csrfUrl: '/dashboard' });
  assert.equal(out.location, '/');

  const blocked = await c.get('/dashboard');
  assert.equal(blocked.location, '/login');

  const relogin = await c.post('/login', { email: 'alice@test.local', password: 'NewPassword123' });
  assert.equal(relogin.location, '/dashboard');
});

test('4-12. End-to-end provider approval, service CRUD, bookings, status flow, reviews, admin controls', async () => {
  const admin = new Client();
  const prov1 = new Client();
  const prov2 = new Client();
  const cust1 = new Client();
  const cust2 = new Client();

  // Register two providers and second customer
  await prov1.post('/register', {
    name: 'Bob Provider',
    email: 'bob@test.local',
    phone: '9876543220',
    password: 'Password123',
    role: 'provider'
  });
  await prov2.post('/register', {
    name: 'Eve Provider',
    email: 'eve@test.local',
    phone: '9876543221',
    password: 'Password123',
    role: 'provider'
  });
  await cust2.post('/register', {
    name: 'Charlie Customer',
    email: 'charlie@test.local',
    phone: '9876543222',
    password: 'Password123',
    role: 'customer'
  });

  await admin.post('/login', { email: 'admin@test.local', password: 'AdminPassword123' });
  await prov1.post('/login', { email: 'bob@test.local', password: 'Password123' });
  await prov2.post('/login', { email: 'eve@test.local', password: 'Password123' });
  await cust1.post('/login', { email: 'alice@test.local', password: 'NewPassword123' });
  await cust2.post('/login', { email: 'charlie@test.local', password: 'Password123' });

  // Role check: customer cannot access provider or admin endpoints
  const forbidden = await cust1.post('/services', { name: 'Hack', description: 'X', price: '100', category: '1' }, { csrfUrl: '/dashboard' });
  assert.equal(forbidden.status, 403);

  // Provider creates a service while Pending -> hidden from public catalog
  await prov1.post('/services', { name: 'Pipe Fix', description: 'Fix leaking pipe', price: '500', category: '1' }, { csrfUrl: '/dashboard' });
  let home = await cust1.get('/');
  assert.doesNotMatch(home.text, /Pipe Fix/);

  // Admin approves Bob and rejects Eve
  const bobRow = db.prepare('SELECT id FROM users WHERE email=?').get('bob@test.local');
  const eveRow = db.prepare('SELECT id FROM users WHERE email=?').get('eve@test.local');
  await admin.post(`/admin/users/${bobRow.id}`, { action: 'Approved' }, { csrfUrl: '/dashboard' });
  await admin.post(`/admin/users/${eveRow.id}`, { action: 'Rejected' }, { csrfUrl: '/dashboard' });

  const eveDash = await prov2.get('/dashboard');
  assert.match(eveDash.text, /Rejected/);

  // Now Bob's service is live and searchable
  home = await cust1.get('/?q=Pipe&cat=1');
  assert.match(home.text, /Pipe Fix/);

  const svcRow = db.prepare('SELECT id FROM services WHERE name=?').get('Pipe Fix');
  const svcPage = await cust1.get(`/services/${svcRow.id}`);
  assert.equal(svcPage.status, 200);

  // Provider edits service
  await prov1.post(
    '/services',
    { id: String(svcRow.id), name: 'Pipe Fix Pro', description: 'Updated desc', price: '650', category: '1', available: 'on' },
    { csrfUrl: '/dashboard' }
  );
  home = await cust1.get('/?q=Pro');
  assert.match(home.text, /Pipe Fix Pro/);

  // Public provider profile works for approved provider, 404 for rejected
  assert.equal((await cust1.get(`/providers/${bobRow.id}`)).status, 200);
  assert.equal((await cust1.get(`/providers/${eveRow.id}`)).status, 404);

  // Past time booking today is rejected
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const pastBook = await cust1.post(
    `/services/${svcRow.id}/book`,
    { date: today, time: '00:00', address: '123 Main St', notes: 'Urgent' },
    { csrfUrl: `/services/${svcRow.id}` }
  );
  assert.equal(pastBook.location, `/services/${svcRow.id}`);

  // Future booking succeeds
  const book1 = await cust1.post(
    `/services/${svcRow.id}/book`,
    { date: '2028-07-10', time: '11:00', address: '123 Main St', notes: 'Ring bell' },
    { csrfUrl: `/services/${svcRow.id}` }
  );
  assert.equal(book1.location, '/dashboard');
  const b1 = db.prepare('SELECT id FROM bookings ORDER BY id DESC LIMIT 1').get();

  // Booking details & invoice ownership checks
  assert.equal((await cust1.get(`/bookings/${b1.id}`)).status, 200);
  assert.equal((await cust1.get(`/bookings/${b1.id}/invoice`)).status, 200);
  assert.equal((await prov1.get(`/bookings/${b1.id}`)).status, 200);
  assert.equal((await admin.get(`/bookings/${b1.id}`)).status, 200);
  assert.equal((await cust2.get(`/bookings/${b1.id}`)).status, 404);
  assert.equal((await cust2.get(`/bookings/${b1.id}/invoice`)).status, 404);

  // Provider advances booking: Pending -> Accepted -> In Progress -> Completed
  for (const status of ['Accepted', 'In Progress', 'Completed']) {
    await prov1.post(`/bookings/${b1.id}/status`, { status }, { csrfUrl: '/dashboard' });
  }
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id=?').get(b1.id).status, 'Completed');

  // Customer submits review once
  await cust1.post(`/bookings/${b1.id}/review`, { rating: '5', comment: 'Great job' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT rating FROM reviews WHERE booking_id=?').get(b1.id).rating, 5);
  // Duplicate review ignored
  await cust1.post(`/bookings/${b1.id}/review`, { rating: '1', comment: 'Dup' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM reviews WHERE booking_id=?').get(b1.id).n, 1);

  // Second booking: Provider rejects
  await cust1.post(
    `/services/${svcRow.id}/book`,
    { date: '2028-07-11', time: '12:00', address: '123 Main St' },
    { csrfUrl: `/services/${svcRow.id}` }
  );
  const b2 = db.prepare('SELECT id FROM bookings ORDER BY id DESC LIMIT 1').get();
  await prov1.post(`/bookings/${b2.id}/status`, { status: 'Rejected' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id=?').get(b2.id).status, 'Rejected');

  // Third booking: Customer cancels
  await cust1.post(
    `/services/${svcRow.id}/book`,
    { date: '2028-07-12', time: '12:00', address: '123 Main St' },
    { csrfUrl: `/services/${svcRow.id}` }
  );
  const b3 = db.prepare('SELECT id FROM bookings ORDER BY id DESC LIMIT 1').get();
  await cust1.post(`/bookings/${b3.id}/status`, { status: 'Cancelled' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT status FROM bookings WHERE id=?').get(b3.id).status, 'Cancelled');

  // Admin category create, rename, delete
  await admin.post('/admin/categories', { name: 'Gardening' }, { csrfUrl: '/dashboard' });
  const cat = db.prepare('SELECT id FROM categories WHERE name=?').get('Gardening');
  assert.ok(cat);
  await admin.post('/admin/categories', { id: String(cat.id), name: 'Lawn Care' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT name FROM categories WHERE id=?').get(cat.id).name, 'Lawn Care');
  await admin.post('/admin/categories', { id: String(cat.id), action: 'delete' }, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT id FROM categories WHERE id=?').get(cat.id), undefined);

  // Provider soft-deletes service
  await prov1.post(`/services/${svcRow.id}/delete`, {}, { csrfUrl: '/dashboard' });
  assert.equal(db.prepare('SELECT available FROM services WHERE id=?').get(svcRow.id).available, 0);

  // Admin deactivates Bob -> Bob loses access and cannot log in
  await admin.post(`/admin/users/${bobRow.id}`, { action: 'toggle' }, { csrfUrl: '/dashboard' });
  assert.equal((await prov1.get('/dashboard')).location, '/login');
  const deactivatedLogin = await new Client().post('/login', { email: 'bob@test.local', password: 'Password123' });
  assert.equal(deactivatedLogin.location, '/login');
});
