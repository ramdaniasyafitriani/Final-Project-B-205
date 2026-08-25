require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// 10 kota besar Indonesia dengan koordinat & elevasi nyata
const cities = [
  { name: 'Jakarta', province: 'DKI Jakarta', lat: -6.2088, lon: 106.8456, elevation: 8 },
  { name: 'Surabaya', province: 'Jawa Timur', lat: -7.2575, lon: 112.7521, elevation: 5 },
  { name: 'Bandung', province: 'Jawa Barat', lat: -6.9175, lon: 107.6191, elevation: 768 },
  { name: 'Medan', province: 'Sumatera Utara', lat: 3.5952, lon: 98.6722, elevation: 25 },
  { name: 'Semarang', province: 'Jawa Tengah', lat: -6.9667, lon: 110.4167, elevation: 2 },
  { name: 'Makassar', province: 'Sulawesi Selatan', lat: -5.1477, lon: 119.4327, elevation: 8 },
  { name: 'Denpasar', province: 'Bali', lat: -8.6705, lon: 115.2126, elevation: 4 },
  { name: 'Surakarta', province: 'Jawa Tengah', lat: -7.5755, lon: 110.8243, elevation: 105 },
  { name: 'Yogyakarta', province: 'DI Yogyakarta', lat: -7.7956, lon: 110.3695, elevation: 113 },
  { name: 'Balikpapan', province: 'Kalimantan Timur', lat: -1.2379, lon: 116.8529, elevation: 5 },
];

const conditions = ['Cerah', 'Cerah Berawan', 'Berawan', 'Hujan Ringan', 'Hujan Sedang', 'Hujan Lebat', 'Badai Petir', 'Kabut'];
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function rand(min, max, decimals = 1) {
  const v = Math.random() * (max - min) + min;
  return Number(v.toFixed(decimals));
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Menghapus data lama...');
    await client.query('TRUNCATE weather_records, request_logs, api_keys, cities, users RESTART IDENTITY CASCADE');

    console.log('Insert cities...');
    const cityIds = [];
    for (const c of cities) {
      const res = await client.query(
        `INSERT INTO cities (name, province, latitude, longitude, elevation_m, timezone)
         VALUES ($1,$2,$3,$4,$5,'Asia/Jakarta') RETURNING id`,
        [c.name, c.province, c.lat, c.lon, c.elevation]
      );
      cityIds.push(res.rows[0].id);
    }

    console.log('Insert weather_records (>=50 data, kompleks)...');
    // 10 kota x 7 hari terakhir = 70 records, dengan pola realistis per kota (elevasi mempengaruhi suhu)
    const today = new Date();
    let total = 0;
    for (let ci = 0; ci < cities.length; ci++) {
      const cityId = cityIds[ci];
      const baseTemp = 32 - cities[ci].elevation / 100; // makin tinggi elevasi, makin dingin
      for (let d = 6; d >= 0; d--) {
        const date = new Date(today);
        date.setDate(date.getDate() - d);
        const dateStr = date.toISOString().split('T')[0];

        const tempMax = rand(baseTemp - 2, baseTemp + 3);
        const tempMin = rand(tempMax - 8, tempMax - 4);
        const tempAvg = Number(((tempMax + tempMin) / 2).toFixed(1));
        const condition = pick(conditions);
        const precipitation = condition.includes('Hujan') || condition.includes('Badai')
          ? rand(2, 95, 1) : rand(0, 1, 1);

        await client.query(
          `INSERT INTO weather_records
           (city_id, record_date, condition, temp_min_c, temp_max_c, temp_avg_c,
            humidity_percent, wind_speed_kmh, wind_direction, precipitation_mm, uv_index, air_quality_index)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            cityId, dateStr, condition, tempMin, tempMax, tempAvg,
            Math.round(rand(55, 95, 0)), rand(3, 35), pick(directions),
            precipitation, rand(1, 11, 1), Math.round(rand(15, 160, 0))
          ]
        );
        total++;
      }
    }
    console.log(`Total weather_records dibuat: ${total}`);

    console.log('Seed selesai ✅');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();