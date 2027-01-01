const Service = require('../models/Service');
const Category = require('../models/Category');
const Review = require('../models/Review');
const User = require('../models/User');
const go = require('../middleware/flash');

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

exports.get = (req, res) => {
  const search = String(req.query.q || '');
  const cat = Number(req.query.cat) || 0;
  res.render('services/home', {
    search,
    cat,
    categories: Category.all(),
    services: Service.search({ search, categoryId: cat })
  });
};

exports.getServicesId = (req, res) => {
  const s = Service.findLiveById(req.params.id);
  if (!s) return res.status(404).render('errors/404', { message: 'Service not found.' });
  res.render('services/service', {
    s,
    today: today(),
    reviews: Review.findByProviderId(s.provider_id)
  });
};

exports.postServices = (req, res) => {
  const { id, name = '', description = '', price, category } = req.body;
  const uid = res.locals.user.id;
  if (!name.trim() || !description.trim() || !(Number(price) > 0) || !Category.exists(category)) {
    return go(req, res, 'Fill every service field.');
  }
  if (id) {
    Service.update({
      id,
      providerId: uid,
      name,
      description,
      price,
      categoryId: category,
      available: req.body.available
    });
  } else {
    Service.create({
      name,
      description,
      price,
      categoryId: category,
      providerId: uid
    });
  }
  go(req, res, 'Service saved.');
};

exports.postServicesIdDelete = (req, res) => {
  Service.softDelete(req.params.id, res.locals.user);
  go(req, res, 'Service removed from listings.');
};

exports.getProvidersId = (req, res) => {
  const p = User.findApprovedProviderById(req.params.id);
  if (!p) return res.status(404).render('errors/404', { message: 'Provider not found.' });
  const reviews = Review.findByProviderId(p.id);
  res.render('services/provider', {
    p,
    reviews,
    avg: reviews.length ? (reviews.reduce((t, r) => t + r.rating, 0) / reviews.length).toFixed(1) : null,
    services: Service.findAvailableByProviderId(p.id)
  });
};
