const express = require('express'), session = require('express-session');
const { one } = require('./models/query');
const app = express(), prod = process.env.NODE_ENV === 'production';
// Fail fast in production if session secret is missing so cookies cannot be forged.
if (prod && !process.env.SESSION_SECRET) throw new Error('Set SESSION_SECRET');
app.set('view engine','ejs'); app.set('trust proxy',1); // Trust Render/reverse-proxy X-Forwarded-Proto for secure cookies.
app.use(express.static('public'), express.urlencoded({extended:false}));
app.use(session({secret:process.env.SESSION_SECRET||'dev-only',resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax',secure:prod,maxAge:864e5}}));
// Populate res.locals (csrf, user, flash) and enforce CSRF on all POST requests.
app.use(require('./middleware/auth'));
app.get('/health',(req,res)=>res.json({ok:!!one('SELECT 1')}));
app.use(require('./routes/serviceRoutes'));
app.use(require('./routes/bookingRoutes'));
app.use(require('./routes/authRoutes'));
app.use(require('./routes/dashboardRoutes'));
app.use(require('./routes/reviewRoutes'));
app.use(require('./routes/adminRoutes'));
app.use(require('./routes/pageRoutes'));
app.use((req,res)=>res.status(404).render('errors/404'));
app.use((err,req,res,next)=>{ console.error(err); res.status(500).render('errors/500'); });
// Only bind a port when run directly so tests can import `app` without port conflicts.
if (require.main === module) {
  app.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Running'));
}
module.exports = app;
