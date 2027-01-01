const User = require('../models/User');
const Category = require('../models/Category');
const go = require('../middleware/flash');

exports.postAdminUsersId = (req, res) => {
  const a = req.body.action;
  const id = req.params.id;
  if (a === 'Approved' || a === 'Rejected') User.setProviderStatus(id, a);
  if (a === 'toggle') User.toggleActive(id);
  go(req, res, 'Account updated.');
};

exports.postAdminCategories = (req, res) => {
  const { id, action } = req.body;
  const name = String(req.body.name || '').trim();
  try {
    if (action === 'delete') Category.remove(id);
    else if (!name) throw new Error('empty');
    else if (id) Category.update(id, name);
    else Category.create(name);
    go(req, res, 'Categories updated.', '/dashboard');
  } catch {
    go(req, res, 'Use a unique name. Categories with services cannot be deleted.', '/dashboard');
  }
};
