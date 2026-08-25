const pool = require('../config/db');
const { generateApiKey } = require('../utils/apiKey');

// GET /api/keys  (JWT) - list semua api key milik user login
async function listKeys(req, res) {
  try {
    const result = await pool.query(
      `SELECT id, key_value, label, is_active, request_limit_per_day, last_used_at, created_at, revoked_at
       FROM api_keys WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('listKeys error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// POST /api/keys  (JWT) - buat api key baru
async function createKey(req, res) {
  const { label } = req.body;
  try {
    const countResult = await pool.query('SELECT COUNT(*)::int AS total FROM api_keys WHERE user_id = $1', [req.user.id]);
    if (countResult.rows[0].total >= 5) {
      return res.status(400).json({ success: false, message: 'Maksimal 5 API key per akun' });
    }

    const keyValue = generateApiKey();
    const result = await pool.query(
      `INSERT INTO api_keys (user_id, key_value, label, request_limit_per_day)
       VALUES ($1,$2,$3,100) RETURNING id, key_value, label, is_active, request_limit_per_day, created_at`,
      [req.user.id, keyValue, label || 'New Key']
    );
    return res.status(201).json({ success: true, message: 'API key berhasil dibuat', data: result.rows[0] });
  } catch (err) {
    console.error('createKey error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// DELETE /api/keys/:id  (JWT) - revoke api key
async function revokeKey(req, res) {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE api_keys SET is_active = false, revoked_at = now()
       WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'API key tidak ditemukan' });
    }
    return res.json({ success: true, message: 'API key berhasil dicabut' });
  } catch (err) {
    console.error('revokeKey error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// GET /api/keys/usage  (JWT) - statistik penggunaan (untuk laporan dashboard)
async function usageStats(req, res) {
  try {
    const result = await pool.query(
      `SELECT ak.id AS api_key_id, ak.label,
              COUNT(rl.id)::int AS total_requests_all_time,
              COUNT(rl.id) FILTER (WHERE rl.requested_at >= CURRENT_DATE)::int AS requests_today
       FROM api_keys ak
       LEFT JOIN request_logs rl ON rl.api_key_id = ak.id
       WHERE ak.user_id = $1
       GROUP BY ak.id, ak.label
       ORDER BY ak.created_at DESC`,
      [req.user.id]
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('usageStats error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

module.exports = { listKeys, createKey, revokeKey, usageStats };