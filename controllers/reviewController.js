const Booking = require('../models/Booking');
const Review = require('../models/Review');
const go = require('../middleware/flash');

exports.postBookingsIdReview = (req, res) => {
  const b = Booking.bookingsFor(res.locals.user, Number(req.params.id) || -1)[0];
  const n = Number(req.body.rating);
  if (b?.status !== 'Completed' || b.rating || ![1, 2, 3, 4, 5].includes(n)) {
    return go(req, res, 'Review not allowed.');
  }
  Review.create({ bookingId: b.id, rating: n, comment: req.body.comment || '' });
  go(req, res, 'Review saved.');
};
