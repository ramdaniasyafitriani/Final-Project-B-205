const pool = require('../config/db');

// GET /api/v1/cities  (API key) - daftar kota yang tersedia
async function getCities(req, res) {
  try {
    const result = await pool.query('SELECT id, name, province, latitude, longitude, elevation_m, timezone FROM cities ORDER BY name');
    return res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (err) {
    console.error('getCities error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// GET /api/v1/weather?city=Jakarta&from=2026-08-20&to=2026-08-26  (API key)
async function getWeather(req, res) {
  const { city, from, to, limit } = req.query;

  try {
    const conditions = [];
    const params = [];
    let idx = 1;

    let query = `
      SELECT w.id, c.name AS city, c.province, w.record_date, w.condition,
             w.temp_min_c, w.temp_max_c, w.temp_avg_c, w.humidity_percent,
             w.wind_speed_kmh, w.wind_direction, w.precipitation_mm,
             w.uv_index, w.air_quality_index
      FROM weather_records w
      JOIN cities c ON c.id = w.city_id
    `;

    if (city) {
      conditions.push(`c.name ILIKE $${idx++}`);
      params.push(city);
    }
    if (from) {
      conditions.push(`w.record_date >= $${idx++}`);
      params.push(from);
    }
    if (to) {
      conditions.push(`w.record_date <= $${idx++}`);
      params.push(to);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY w.record_date DESC, c.name ASC';
    query += ` LIMIT $${idx++}`;
    params.push(Math.min(Number(limit) || 50, 200));

    const result = await pool.query(query, params);
    return res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (err) {
    console.error('getWeather error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// GET /api/v1/weather/:cityName/latest  (API key) - data cuaca terbaru satu kota
async function getLatestByCity(req, res) {
  const { cityName } = req.params;
  try {
    const result = await pool.query(
      `SELECT c.name AS city, c.province, w.record_date, w.condition,
              w.temp_min_c, w.temp_max_c, w.temp_avg_c, w.humidity_percent,
              w.wind_speed_kmh, w.wind_direction, w.precipitation_mm,
              w.uv_index, w.air_quality_index
       FROM weather_records w
       JOIN cities c ON c.id = w.city_id
       WHERE c.name ILIKE $1
       ORDER BY w.record_date DESC
       LIMIT 1`,
      [cityName]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Data untuk kota tersebut tidak ditemukan' });
    }
    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getLatestByCity error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

// GET /api/v1/stats/summary  (API key) - agregasi statistik (kompleksitas data)
async function getStatsSummary(req, res) {
  try {
    const result = await pool.query(`
      SELECT c.name AS city, c.province,
             ROUND(AVG(w.temp_avg_c)::numeric, 1) AS avg_temp_c,
             ROUND(AVG(w.humidity_percent)::numeric, 1) AS avg_humidity,
             ROUND(SUM(w.precipitation_mm)::numeric, 1) AS total_precipitation_mm,
             MODE() WITHIN GROUP (ORDER BY w.condition) AS most_common_condition,
             ROUND(AVG(w.air_quality_index)::numeric, 0) AS avg_air_quality_index
      FROM weather_records w
      JOIN cities c ON c.id = w.city_id
      GROUP BY c.name, c.province
      ORDER BY avg_temp_c DESC
    `);
    return res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (err) {
    console.error('getStatsSummary error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server' });
  }
}

module.exports = { getCities, getWeather, getLatestByCity, getStatsSummary };