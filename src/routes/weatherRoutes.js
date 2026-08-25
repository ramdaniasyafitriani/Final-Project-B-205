const express = require('express');
const router = express.Router();
const { getCities, getWeather, getLatestByCity, getStatsSummary } = require('../controllers/weatherController.js');
const authApiKey = require('../middleware/apiKeyMiddleware.js');
// PERBAIKAN: Sesuaikan dengan nama file fisik loggerMiddleware.js
const logRequest = require('../middleware/loggerMiddleware.js'); 

router.use(authApiKey, logRequest);

router.get('/cities', getCities);
router.get('/weather', getWeather);
router.get('/weather/:cityName/latest', getLatestByCity);
router.get('/stats/summary', getStatsSummary);

module.exports = router;