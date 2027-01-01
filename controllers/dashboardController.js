const User = require('../models/User');
const Category = require('../models/Category');
const Service = require('../models/Service');
const Booking = require('../models/Booking');

exports.getDashboard = (req, res) => {
  const u = res.locals.user;
  const bookings = Booking.bookingsFor(u);
  const n = (s) => bookings.filter((b) => b.status === s).length;
  const stats = {
    Bookings: bookings.length,
    Pending: n('Pending'),
    Accepted: n('Accepted'),
    Completed: n('Completed')
  };
  if (u.role === 'provider') {
    stats['Earnings ₹'] = bookings
      .filter((b) => b.status === 'Completed')
      .reduce((t, b) => t + b.price, 0);
  }
  if (u.role === 'admin') {
    for (const r of ['customer', 'provider']) stats[r + 's'] = User.countByRole(r);
  }
  if (u.role !== 'customer') {
    stats.Services = Service.countAvailableForUser(u);
  }
  const f = (k) => String(req.query[k] || '');
  const has = (o, keys) => keys.some((k) => String(o[k]).toLowerCase().includes(f('q').toLowerCase()));
  const shown = bookings.filter(
    (b) => (!f('status') || b.status === f('status')) && has(b, ['id', 'service_name', 'customer', 'provider'])
  );

  const users = u.role === 'admin' ? User.listNonAdmins() : [];
  const pendingProviders = users.filter((x) => x.role === 'provider' && x.status === 'Pending');
  const activity =
    u.role === 'admin'
      ? [
          ...bookings.slice(0, 5).map((b) => ({
            type: 'Booking',
            detail: `#${b.id} ${b.service_name} (${b.status}) — ${b.customer} with ${b.provider}`,
            at: b.created_at
          })),
          ...users.slice(0, 5).map((x) => ({
            type: 'User',
            detail: `${x.name} joined as ${x.role}${x.role === 'provider' ? ` (${x.status})` : ''}`,
            at: x.created_at
          }))
        ]
          .sort((a, b) => String(b.at).localeCompare(String(a.at)))
          .slice(0, 8)
      : [];

  res.render(`${u.role}/dashboard`, {
    f,
    has,
    recent: bookings.slice(0, 3),
    bookings: shown,
    stats,
    FLOW: Booking.FLOW,
    categories: Category.all(),
    approval: User.getProviderApprovalStatus(u.id),
    services: u.role === 'customer' ? [] : Service.findForDashboard(u),
    users,
    pendingProviders,
    activity
  });
};
