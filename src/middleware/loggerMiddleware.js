const pool = require('../config/db');

/**
 * Mencatat setiap request ke endpoint data (setelah response dikirim)
 * ke tabel request_logs, untuk keperluan rate-limiting & analytics/laporan.
 */
function logRequest(req, res, next) {
  res.on('finish', () => {
    if (!req.apiKeyId) return;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    pool.query(
      `INSERT INTO request_logs (api_key_id, endpoint, method, status_code, ip_address)
       VALUES ($1,$2,$3,$4,$5)`,
      [req.apiKeyId, req.originalUrl, req.method, res.statusCode, ip]
    ).catch(err => console.error('Gagal mencatat log request:', err.message));
  });
  next();
}

module.exports = logRequest;