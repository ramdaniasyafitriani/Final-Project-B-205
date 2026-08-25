const express = require('express');
const router = express.Router();
const { listKeys, createKey, revokeKey, usageStats } = require('../controllers/apiKeyController.js');
const authJwt = require('../middleware/authMiddleware.js');

// Semua route di sini butuh login JWT (dashboard pemilik akun)
router.use(authJwt);

router.get('/', listKeys);
router.post('/', createKey);
router.delete('/:id', revokeKey);
router.get('/usage/stats', usageStats);

module.exports = router;