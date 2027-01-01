const router = require('express').Router();
const c = require('../controllers/authController');
const only = require('../middleware/roleCheck');

router.get('/login', c.getLogin);
router.get('/register', c.getRegister);
router.post('/register', c.postRegister);
router.post('/login', c.postLogin);
router.post('/logout', c.postLogout);
router.get('/register/provider', c.getRegisterProvider);
router.get('/profile', only(), c.getProfile);
router.post('/profile', only(), c.postProfile);
router.post('/password', only(), c.postPassword);

module.exports = router;
