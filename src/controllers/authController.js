const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { generateToken } = require('../utils/jwt');
const { generateApiKey } = require('../utils/apiKey');

// POST /api/auth/register
async function register(req, res) {
  const { full_name, email, password } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ success: false, message: 'full_name, email, dan password wajib diisi' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password minimal 6 karakter' });
  }

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Email sudah terdaftar' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const userResult = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, plan)
       VALUES ($1,$2,$3,'free') RETURNING id, full_name, email, plan, created_at`,
      [full_name, email, passwordHash]
    );
    const user = userResult.rows[0];

    // Otomatis buatkan satu API key default saat registrasi
    const apiKeyValue = generateApiKey();
    await pool.query(
      `INSERT INTO api_keys (user_id, key_value, label, request_limit_per_day)
       VALUES ($1,$2,'Default Key',100)`,
      [user.id, apiKeyValue]
    );

    const token = generateToken({ id: user.id, email: user.email });

    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil',
      data: { user, token, api_key: apiKeyValue }
    });
  } catch (err) {
    console.error('register error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'email dan password wajib diisi' });
  }

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Email atau password salah' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Email atau password salah' });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Akun dinonaktifkan' });
    }

    const token = generateToken({ id: user.id, email: user.email });

    return res.json({
      success: true,
      message: 'Login berhasil',
      data: {
        user: { id: user.id, full_name: user.full_name, email: user.email, plan: user.plan },
        token
      }
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// GET /api/auth/me  (butuh JWT)
async function me(req, res) {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, plan, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    }
    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('me error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

module.exports = { register, login, me };