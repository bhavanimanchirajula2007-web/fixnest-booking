const crypto = require('crypto');
const User = require('../models/User');

module.exports = (req, res, next) => {
  req.session.csrf ||= crypto.randomBytes(24).toString('hex');
  res.locals.csrf = req.session.csrf;
  res.locals.user = User.findActiveById(req.session.uid || 0);
  res.locals.flash = req.session.flash;
  delete req.session.flash;
  if (req.method === 'POST' && req.body._csrf !== req.session.csrf) {
    return res.status(403).render('errors/403', { message: 'Form expired. Go back and reload.' });
  }
  next();
};
