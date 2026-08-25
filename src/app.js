const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/authRoutes');
const apiKeyRoutes = require('./routes/apiKeyRoutes');
const weatherRoutes = require('./routes/weatherRoutes');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('tiny'));

// Rate limit global sebagai lapisan proteksi tambahan (di luar kuota per API key)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Terlalu banyak request, coba lagi nanti' }
});
app.use(globalLimiter);

// Root / health check
app.get('/', (req, res) => {
  res.json({
    success: true,
    name: 'Weather & Climate Data API',
    description: 'SaaS API penyedia data cuaca & iklim kota-kota di Indonesia',
    docs: '/api/docs',
    version: '1.0.0'
  });
});

app.get('/api/docs', (req, res) => {
  res.json({
    success: true,
    message: 'Dokumentasi ringkas endpoint',
    auth_dashboard_jwt: {
      'POST /api/auth/register': 'Daftar akun baru, otomatis dapat 1 API key',
      'POST /api/auth/login': 'Login, mengembalikan JWT token',
      'GET /api/auth/me': 'Profil user (butuh header Authorization: Bearer <jwt>)'
    },
    api_key_management_jwt: {
      'GET /api/keys': 'List API key milik akun (JWT)',
      'POST /api/keys': 'Buat API key baru (JWT)',
      'DELETE /api/keys/:id': 'Cabut/revoke API key (JWT)',
      'GET /api/keys/usage/stats': 'Statistik pemakaian API key (JWT)'
    },
    data_endpoints_api_key: {
      'GET /api/v1/cities': 'Daftar kota tersedia (header x-api-key)',
      'GET /api/v1/weather?city=&from=&to=&limit=': 'Data cuaca dengan filter (header x-api-key)',
      'GET /api/v1/weather/:cityName/latest': 'Data cuaca terbaru satu kota (header x-api-key)',
      'GET /api/v1/stats/summary': 'Statistik agregat per kota (header x-api-key)'
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/keys', apiKeyRoutes);
app.use('/api/v1', weatherRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Terjadi kesalahan internal pada server' });
});

module.exports = app;