const Database = require('better-sqlite3'), bcrypt = require('bcryptjs');
if (process.env.NODE_ENV === 'production' && !process.env.DB_PATH) throw new Error('Set DB_PATH in production');
const db = new Database(process.env.DB_PATH || './local.db');
db.pragma('foreign_keys = ON');
const T = 'created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP';
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,phone TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN('admin','customer','provider')),active INTEGER NOT NULL DEFAULT 1,${T});
CREATE TABLE IF NOT EXISTS provider_profiles(user_id INTEGER PRIMARY KEY REFERENCES users(id),status TEXT NOT NULL DEFAULT 'Pending',${T});
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,${T});
CREATE TABLE IF NOT EXISTS services(id INTEGER PRIMARY KEY,provider_id INTEGER NOT NULL REFERENCES users(id),category_id INTEGER NOT NULL REFERENCES categories(id),
 name TEXT NOT NULL,description TEXT NOT NULL,price REAL NOT NULL CHECK(price>0),available INTEGER NOT NULL DEFAULT 1,${T});
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES users(id),service_id INTEGER NOT NULL REFERENCES services(id),
 service_name TEXT NOT NULL,price REAL NOT NULL,date TEXT NOT NULL,time TEXT NOT NULL,address TEXT NOT NULL,notes TEXT,
 status TEXT NOT NULL DEFAULT 'Pending',payment TEXT NOT NULL DEFAULT 'Unpaid',${T});
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id),rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),comment TEXT,${T});
CREATE INDEX IF NOT EXISTS i1 ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS i2 ON bookings(service_id);
CREATE INDEX IF NOT EXISTS i3 ON services(provider_id);`);
if (!db.prepare('SELECT 1 FROM categories').get()) for (const c of ['Plumbing','Electrical Work','AC Repair','Home Cleaning','Painting','Computer Repair'])
  db.prepare('INSERT OR IGNORE INTO categories(name) VALUES(?)').run(c);
const { ADMIN_EMAIL: e, ADMIN_PASSWORD: p } = process.env;
if (e && p) db.prepare("INSERT OR IGNORE INTO users(name,email,password,phone,role) VALUES('Admin',?,?,'-','admin')").run(e.toLowerCase(), bcrypt.hashSync(p,10));
module.exports = db;
