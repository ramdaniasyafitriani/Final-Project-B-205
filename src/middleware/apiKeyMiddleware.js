const pool = require('../config/db');

/**
 * Middleware ini melindungi endpoint DATA (weather, cities, stats).
 * Ini adalah inti model bisnis SaaS: pengguna eksternal mengakses data
 * dengan menyertakan API key mereka, BUKAN dengan JWT.
 * Header yang diharapkan: x-api-key: <api_key>
 *
 * Juga melakukan pencatatan log (request_logs) dan pengecekan kuota harian.
 */
async function authApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return res.status(401).json({
      success: false,
      message: 'API key tidak ditemukan. Sertakan header x-api-key'
    });
  }

  try {
    const result = await pool.query(
      `SELECT ak.id, ak.user_id, ak.is_active, ak.request_limit_per_day, u.plan
       FROM api_keys ak
       JOIN users u ON u.id = ak.user_id
       WHERE ak.key_value = $1`,
      [apiKey]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'API key tidak valid' });
    }

    const keyData = result.rows[0];

    if (!keyData.is_active) {
      return res.status(403).json({ success: false, message: 'API key sudah dinonaktifkan / dicabut' });
    }

    // Cek kuota pemakaian harian berdasarkan request_logs
    const usageResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM request_logs
       WHERE api_key_id = $1 AND requested_at >= CURRENT_DATE`,
      [keyData.id]
    );
    const usageToday = usageResult.rows[0].total;

    if (usageToday >= keyData.request_limit_per_day) {
      return res.status(429).json({
        success: false,
        message: `Kuota harian tercapai (${keyData.request_limit_per_day} request/hari untuk plan '${keyData.plan}')`
      });
    }

    req.apiKeyId = keyData.id;
    req.userId = keyData.user_id;

    // Update last_used_at (tanpa menunggu / non-blocking)
    pool.query('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [keyData.id]).catch(() => {});

    next();
  } catch (err) {
    console.error('authApiKey error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

module.exports = authApiKey;