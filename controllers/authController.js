const bcrypt = require('bcryptjs');
const User = require('../models/User');
const go = require('../middleware/flash');

exports.getLogin = (req, res) => res.render('auth/auth', { mode: 'login' });

exports.getRegister = (req, res) => res.render('auth/auth', { mode: 'register' });

exports.postRegister = (req, res) => {
  const { name = '', email = '', phone = '', password = '', role } = req.body;
  if (
    !name.trim() ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    !/^\d{10}$/.test(phone) ||
    password.length < 8 ||
    !['customer', 'provider'].includes(role)
  ) {
    return go(req, res, 'Use a valid email, 10-digit phone and 8+ character password.', '/register');
  }
  try {
    User.create({
      name,
      email,
      phone,
      passwordHash: bcrypt.hashSync(password, 10),
      role
    });
  } catch {
    return go(req, res, 'That email is already registered.', '/register');
  }
  go(req, res, 'Account created. Log in.', '/login');
};

exports.postLogin = (req, res, next) => {
  const u = User.findActiveByEmail(req.body.email);
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password)) {
    return go(req, res, 'Wrong email or password.', '/login');
  }
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.uid = u.id;
    res.redirect('/dashboard');
  });
};

exports.postLogout = (req, res) => req.session.destroy(() => res.redirect('/'));

exports.getRegisterProvider = (req, res) => res.render('auth/auth', { mode: 'register', provider: true });

exports.getProfile = (req, res) => res.render('auth/profile');

exports.postProfile = (req, res) => {
  const { name = '', phone = '' } = req.body;
  if (!name.trim() || !/^\d{10}$/.test(phone)) {
    return go(req, res, 'Enter a name and 10-digit phone.', '/profile');
  }
  User.updateProfile(res.locals.user.id, { name, phone });
  go(req, res, 'Profile saved.', '/profile');
};

exports.postPassword = (req, res) => {
  const { current = '', password = '' } = req.body;
  const id = res.locals.user.id;
  const currentHash = User.findPasswordById(id);
  if (password.length < 8 || !currentHash || !bcrypt.compareSync(current, currentHash)) {
    return go(req, res, 'Check your current password. The new one needs 8+ characters.', '/profile');
  }
  User.updatePassword(id, bcrypt.hashSync(password, 10));
  go(req, res, 'Password changed.', '/profile');
};
