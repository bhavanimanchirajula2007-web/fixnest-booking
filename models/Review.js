const { q, run } = require('./query');

exports.findByProviderId = (providerId) =>
  q(
    `SELECT r.*,u.name FROM reviews r
     JOIN bookings b ON b.id=r.booking_id
     JOIN users u ON u.id=b.customer_id
     JOIN services x ON x.id=b.service_id
     WHERE x.provider_id=?
     ORDER BY r.id DESC`,
    providerId
  );

exports.create = ({ bookingId, rating, comment = '' }) =>
  run('INSERT INTO reviews(booking_id,rating,comment) VALUES(?,?,?)', bookingId, rating, comment);
