const router = require('express').Router();
const c = require('../controllers/reviewController');
const only = require('../middleware/roleCheck');

router.post('/bookings/:id/review', only('customer'), c.postBookingsIdReview);

module.exports = router;
