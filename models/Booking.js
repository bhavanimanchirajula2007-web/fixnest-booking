const { q, run } = require('./query');

// Role-based state machine: defines which target statuses each role can transition to from a given status.
const FLOW = {
  customer: { Pending: ['Cancelled'], Accepted: ['Cancelled'] },
  provider: { Pending: ['Accepted', 'Rejected'], Accepted: ['In Progress'], 'In Progress': ['Completed'] },
  admin: {
    Pending: ['Accepted', 'Rejected', 'Cancelled'],
    Accepted: ['In Progress', 'Cancelled'],
    'In Progress': ['Completed', 'Cancelled']
  }
};

// Scopes booking queries by user role so customers/providers only see their own records.
const bookingsFor = (u, id = 0) =>
  q(
    `SELECT b.*,c.name customer,c.phone,v.name provider,v.phone provider_phone,r.rating,r.comment review_comment
     FROM bookings b
     JOIN users c ON c.id=b.customer_id
     JOIN services s ON s.id=b.service_id
     JOIN users v ON v.id=s.provider_id
     LEFT JOIN reviews r ON r.booking_id=b.id
     WHERE (?='admin' OR (?='customer' AND b.customer_id=?) OR (?='provider' AND s.provider_id=?)) AND (?=0 OR b.id=?)
     ORDER BY b.id DESC`,
    u.role,
    u.role,
    u.id,
    u.role,
    u.id,
    id,
    id
  );

const create = ({ customerId, serviceId, serviceName, price, date, time, address, notes = '' }) =>
  run(
    'INSERT INTO bookings(customer_id,service_id,service_name,price,date,time,address,notes) VALUES(?,?,?,?,?,?,?,?)',
    customerId,
    serviceId,
    serviceName,
    price,
    date,
    time,
    address.trim(),
    notes
  );

const updateStatus = (id, status) =>
  run('UPDATE bookings SET status=? WHERE id=?', status, id);

module.exports = { FLOW, bookingsFor, create, updateStatus };
