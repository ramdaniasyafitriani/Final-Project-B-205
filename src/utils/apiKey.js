const crypto = require('crypto');

/**
 * Generate API key dengan prefix "wapi_" agar mudah dikenali,
 * diikuti 40 karakter hex acak.
 */
function generateApiKey() {
  const random = crypto.randomBytes(20).toString('hex');
  return `wapi_${random}`;
}

module.exports = { generateApiKey };