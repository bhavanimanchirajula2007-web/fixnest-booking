const router = require('express').Router();
const c = require('../controllers/dashboardController');
const only = require('../middleware/roleCheck');

router.get('/dashboard', only(), c.getDashboard);

module.exports = router;
