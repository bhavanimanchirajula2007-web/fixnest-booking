const router = require('express').Router();
const c = require('../controllers/serviceController');
const only = require('../middleware/roleCheck');

router.get('/', c.get);
router.get('/services/:id', c.getServicesId);
router.post('/services', only('provider'), c.postServices);
router.post('/services/:id/delete', only('provider','admin'), c.postServicesIdDelete);
router.get('/providers/:id', c.getProvidersId);

module.exports = router;
