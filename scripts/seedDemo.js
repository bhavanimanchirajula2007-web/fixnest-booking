const crypto = require('crypto');
const bcrypt = require('bcryptjs');

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed demo data in production.');
  process.exit(1);
}

process.env.DB_PATH = process.env.DEMO_DB_PATH || process.env.DB_PATH || './demo.db';

const db = require('../config/database');

const demoPassword = process.env.DEMO_PASSWORD || crypto.randomBytes(9).toString('base64url');
const hash = bcrypt.hashSync(demoPassword, 10);

const upsertUser = (name, email, phone, role) => {
  db.prepare(
    'INSERT OR IGNORE INTO users(name,email,password,phone,role) VALUES(?,?,?,?,?)'
  ).run(name, email, hash, phone, role);
  return db.prepare('SELECT id FROM users WHERE email=?').get(email).id;
};

db.transaction(() => {
  const providerId = upsertUser('Demo Provider', 'provider1@demo.fixnest.local', '9876543210', 'provider');
  db.prepare("INSERT OR IGNORE INTO provider_profiles(user_id,status) VALUES(?,'Approved')").run(providerId);

  const pendingId = upsertUser('Demo Pending Provider', 'pending.provider@demo.fixnest.local', '9876543211', 'provider');
  db.prepare("INSERT OR IGNORE INTO provider_profiles(user_id,status) VALUES(?,'Pending')").run(pendingId);

  const customerId = upsertUser('Demo Customer', 'customer1@demo.fixnest.local', '9876543212', 'customer');

  const cats = Object.fromEntries(
    db.prepare('SELECT id,name FROM categories').all().map((c) => [c.name, c.id])
  );

  const ensureService = (name, description, price, catName) => {
    const existing = db
      .prepare('SELECT id FROM services WHERE provider_id=? AND name=?')
      .get(providerId, name);
    if (existing) return existing.id;
    return db
      .prepare('INSERT INTO services(provider_id,category_id,name,description,price) VALUES(?,?,?,?,?)')
      .run(providerId, cats[catName], name, description, price).lastInsertRowid;
  };

  const s1 = ensureService('Pipe Leak Repair', 'Fix kitchen or bathroom pipe leaks quickly.', 499, 'Plumbing');
  const s2 = ensureService('Ceiling Fan Installation', 'Safe mounting and wiring check.', 699, 'Electrical Work');
  ensureService('Split AC Gas Refill', 'Cooling check and refrigerant top-up.', 1499, 'AC Repair');
  ensureService('Deep Kitchen Cleaning', 'Degreasing, tiles, and cabinet wipe-down.', 1199, 'Home Cleaning');

  const existingBooking = db
    .prepare('SELECT id FROM bookings WHERE customer_id=? AND service_id=?')
    .get(customerId, s1);

  if (!existingBooking) {
    const b1 = db
      .prepare(
        "INSERT INTO bookings(customer_id,service_id,service_name,price,date,time,address,notes,status) VALUES(?,?,?,?,?,?,?,?,'Completed')"
      )
      .run(customerId, s1, 'Pipe Leak Repair', 499, '2026-12-20', '10:30', '42 Demo Residency, Bengaluru', 'Call at gate').lastInsertRowid;

    db.prepare('INSERT OR IGNORE INTO reviews(booking_id,rating,comment) VALUES(?,?,?)').run(
      b1,
      5,
      'Prompt arrival and clean repair.'
    );

    db.prepare(
      "INSERT INTO bookings(customer_id,service_id,service_name,price,date,time,address,notes,status) VALUES(?,?,?,?,?,?,?,?,'Pending')"
    ).run(customerId, s2, 'Ceiling Fan Installation', 699, '2028-06-15', '14:00', '42 Demo Residency, Bengaluru', 'Living room fan');
  }
})();

console.log(`Demo data seeded into ${process.env.DB_PATH}`);
console.log('Demo accounts: customer1@demo.fixnest.local, provider1@demo.fixnest.local, pending.provider@demo.fixnest.local');
if (!process.env.DEMO_PASSWORD) {
  console.log(`Generated demo password (set DEMO_PASSWORD to override): ${demoPassword}`);
}
