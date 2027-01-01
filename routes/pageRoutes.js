const router = require('express').Router();
const c = require('../controllers/pageController');

router.get('/about', c.getAbout);
router.get('/contact', c.getContact);

module.exports = router;
