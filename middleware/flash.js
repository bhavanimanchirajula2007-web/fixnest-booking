module.exports = (req,res,msg,url='/dashboard') => { req.session.flash = msg; res.redirect(url); };
