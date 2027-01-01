const router = require('express').Router();
const c = require('../controllers/adminController');
const only = require('../middleware/roleCheck');

router.post('/admin/users/:id', only('admin'), c.postAdminUsersId);
router.post('/admin/categories', only('admin'), c.postAdminCategories);

module.exports = router;
