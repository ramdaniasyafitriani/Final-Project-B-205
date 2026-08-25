// Entry point khusus Vercel Serverless Functions.
// Vercel akan mengarahkan semua request ke file ini (lihat vercel.json),
// yang membungkus Express app yang sama dipakai untuk local dev.
const app = require('../src/app');

module.exports = app;