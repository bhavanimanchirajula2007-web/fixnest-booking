exports.getAbout = (req, res) => res.render('services/info', { page: 'about' });

exports.getContact = (req, res) => res.render('services/info', { page: 'contact', email: process.env.CONTACT_EMAIL || process.env.ADMIN_EMAIL });
