const Service = require('../models/Service');
const Booking = require('../models/Booking');
const go = require('../middleware/flash');

// Enforce future date/time in Asia/Kolkata so same-day past slots cannot be booked.
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const nowTime = () =>
  new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit'
  });

exports.postServicesIdBook = (req, res) => {
  const s = Service.findLiveById(req.params.id);
  const { date = '', time = '', address = '', notes = '' } = req.body;
  const isPast = date < today() || (date === today() && time <= nowTime());
  if (!s || !/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time) || isPast || !address.trim()) {
    return go(
      req,
      res,
      'Enter a future date and time and your address.',
      `/services/${Number(req.params.id)}`
    );
  }
  Booking.create({
    customerId: res.locals.user.id,
    serviceId: s.id,
    serviceName: s.name,
    price: s.price,
    date,
    time,
    address,
    notes
  });
  go(req, res, 'Booking requested.');
};

exports.getBookingsId = (req, res) => {
  const b = Booking.bookingsFor(res.locals.user, Number(req.params.id) || -1)[0];
  b
    ? res.render('customer/booking', { b, FLOW: Booking.FLOW })
    : res.status(404).render('errors/404', { message: 'Booking not found.' });
};

exports.postBookingsIdStatus = (req, res) => {
  const u = res.locals.user;
  const b = Booking.bookingsFor(u, Number(req.params.id) || -1)[0];
  if (!b || !Booking.FLOW[u.role][b.status]?.includes(req.body.status)) {
    return go(req, res, 'That change is not allowed.');
  }
  Booking.updateStatus(b.id, req.body.status);
  go(req, res, 'Status updated.');
};

exports.getBookingsIdInvoice = (req, res) => {
  const b = Booking.bookingsFor(res.locals.user, Number(req.params.id) || -1)[0];
  b
    ? res.render('customer/invoice', { b })
    : res.status(404).render('errors/404', { message: 'Booking not found.' });
};
