const db = require('../config/database');
exports.db = db;
exports.q = (s,...a) => db.prepare(s).all(...a);
exports.one = (s,...a) => db.prepare(s).get(...a);
exports.run = (s,...a) => db.prepare(s).run(...a);
