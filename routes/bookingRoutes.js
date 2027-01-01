const router = require('express').Router();
const c = require('../controllers/bookingController');
const only = require('../middleware/roleCheck');

router.post('/services/:id/book', only('customer'), c.postServicesIdBook);
router.get('/bookings/:id', only(), c.getBookingsId);
router.post('/bookings/:id/status', only(), c.postBookingsIdStatus);
router.get('/bookings/:id/invoice', only(), c.getBookingsIdInvoice);

module.exports = router;
