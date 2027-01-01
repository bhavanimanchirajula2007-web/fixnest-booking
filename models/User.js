const { db, q, one, run } = require('./query');

exports.findActiveById = (id) =>
  one('SELECT id,name,email,phone,role FROM users WHERE id=? AND active=1', id);

exports.findActiveByEmail = (email) =>
  one('SELECT * FROM users WHERE email=? AND active=1', String(email || '').toLowerCase());

exports.findPasswordById = (id) =>
  one('SELECT password FROM users WHERE id=?', id)?.password || null;

exports.create = ({ name, email, phone, passwordHash, role }) =>
  db.transaction(() => {
    const id = run(
      'INSERT INTO users(name,email,password,phone,role) VALUES(?,?,?,?,?)',
      name.trim(),
      email.toLowerCase(),
      passwordHash,
      phone,
      role
    ).lastInsertRowid;
    if (role === 'provider') run('INSERT INTO provider_profiles(user_id) VALUES(?)', id);
    return id;
  })();

exports.updateProfile = (id, { name, phone }) =>
  run('UPDATE users SET name=?,phone=? WHERE id=?', name.trim(), phone, id);

exports.updatePassword = (id, passwordHash) =>
  run('UPDATE users SET password=? WHERE id=?', passwordHash, id);

exports.findApprovedProviderById = (id) =>
  one(
    "SELECT u.id,u.name FROM users u JOIN provider_profiles p ON p.user_id=u.id WHERE u.id=? AND u.active=1 AND p.status='Approved'",
    id
  );

exports.getProviderApprovalStatus = (userId) =>
  one('SELECT status FROM provider_profiles WHERE user_id=?', userId)?.status;

exports.countByRole = (role) =>
  one('SELECT COUNT(*) n FROM users WHERE role=?', role).n;

exports.listNonAdmins = () =>
  q(
    "SELECT u.id,u.name,u.email,u.phone,u.role,u.active,u.created_at,p.status FROM users u LEFT JOIN provider_profiles p ON p.user_id=u.id WHERE role!='admin' ORDER BY u.id DESC"
  );

exports.setProviderStatus = (userId, status) =>
  run('UPDATE provider_profiles SET status=? WHERE user_id=?', status, userId);

exports.toggleActive = (userId) =>
  run("UPDATE users SET active=1-active WHERE id=? AND role!='admin'", userId);
