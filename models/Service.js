const { q, one, run } = require('./query');

const LIVE = `SELECT s.*,c.name category,u.name provider,
 (SELECT ROUND(AVG(r.rating),1) FROM reviews r JOIN bookings b ON b.id=r.booking_id JOIN services x ON x.id=b.service_id WHERE x.provider_id=s.provider_id) rating
 FROM services s JOIN categories c ON c.id=s.category_id JOIN users u ON u.id=s.provider_id JOIN provider_profiles p ON p.user_id=u.id
 WHERE s.available=1 AND u.active=1 AND p.status='Approved'`;

exports.LIVE = LIVE;

exports.search = ({ search = '', categoryId = 0 }) =>
  q(`${LIVE} AND s.name LIKE ? AND (?=0 OR s.category_id=?)`, `%${search}%`, categoryId, categoryId);

exports.findLiveById = (id) => one(`${LIVE} AND s.id=?`, id);

exports.findAvailableByProviderId = (providerId) =>
  q('SELECT * FROM services WHERE provider_id=? AND available=1', providerId);

exports.countAvailableForUser = (user) =>
  one("SELECT COUNT(*) n FROM services WHERE available=1 AND (?='admin' OR provider_id=?)", user.role, user.id).n;

exports.findForDashboard = (user) =>
  q(
    `SELECT s.*, c.name category, u.name provider
     FROM services s
     JOIN categories c ON c.id=s.category_id
     JOIN users u ON u.id=s.provider_id
     WHERE ?='admin' OR s.provider_id=?
     ORDER BY s.id DESC`,
    user.role,
    user.id
  );

exports.create = ({ name, description, price, categoryId, providerId }) =>
  run(
    'INSERT INTO services(name,description,price,category_id,provider_id) VALUES(?,?,?,?,?)',
    name.trim(),
    description.trim(),
    Number(price),
    categoryId,
    providerId
  );

exports.update = ({ id, providerId, name, description, price, categoryId, available }) =>
  run(
    'UPDATE services SET name=?,description=?,price=?,category_id=?,available=? WHERE id=? AND provider_id=?',
    name.trim(),
    description.trim(),
    Number(price),
    categoryId,
    available ? 1 : 0,
    id,
    providerId
  );

exports.softDelete = (id, user) =>
  run("UPDATE services SET available=0 WHERE id=? AND (?='admin' OR provider_id=?)", id, user.role, user.id);
