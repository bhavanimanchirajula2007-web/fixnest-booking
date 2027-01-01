module.exports = (...r) => (req, res, next) =>
  !res.locals.user
    ? res.redirect('/login')
    : r.length && !r.includes(res.locals.user.role)
      ? res.status(403).render('errors/403', { message: 'Access denied.' })
      : next();
