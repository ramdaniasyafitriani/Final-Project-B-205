const { verifyToken } = require('../utils/jwt');

/**
 * Middleware ini melindungi endpoint dashboard (bukan endpoint data publik).
 * Digunakan untuk: registrasi/login/manajemen API key/lihat profil.
 * Header yang diharapkan: Authorization: Bearer <jwt_token>
 */
function authJwt(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Token JWT tidak ditemukan. Sertakan header Authorization: Bearer <token>'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);
    req.user = decoded; // { id, email }
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Token JWT tidak valid atau sudah kadaluarsa'
    });
  }
}

module.exports = authJwt;