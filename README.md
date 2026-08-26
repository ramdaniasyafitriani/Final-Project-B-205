# 🌦️ Weather & Climate Data API (SaaS)

SaaS API penyedia **data cuaca & iklim** kota-kota besar di Indonesia. Mirip model bisnis OpenRouter/OpenWeatherMap: pengguna mendaftar akun (login **JWT**), mendapatkan **API key**, lalu mengakses data cuaca melalui API key tersebut dengan kuota harian per plan.

## 🧱 Tech Stack
- **Express.js** — REST API framework
- **PostgreSQL (Supabase)** — database
- **JWT (jsonwebtoken)** — autentikasi dashboard/akun
- **API Key custom** — autentikasi akses data (model SaaS)
- **Vercel** — hosting/deploy (serverless)
- **bcryptjs** — hashing password

## 🗂️ Struktur Tabel (5 tabel)

Skema lengkap ada di [`db/schema.sql`](./db/schema.sql). Relasi: `users 1—N api_keys`, `api_keys 1—N request_logs`, `cities 1—N weather_records`.

### 1. `users` — akun pengguna platform
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | UUID (PK) | default `uuid_generate_v4()` |
| full_name | VARCHAR(150) | nama lengkap |
| email | VARCHAR(150) | unik, dipakai login |
| password_hash | VARCHAR(255) | hash bcrypt, bukan plaintext |
| plan | VARCHAR(20) | `free` \| `pro` \| `business` |
| is_active | BOOLEAN | default `true` |
| created_at | TIMESTAMPTZ | default `now()` |
| updated_at | TIMESTAMPTZ | auto-update via trigger |

### 2. `api_keys` — API key milik tiap user
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | UUID (PK) | default `uuid_generate_v4()` |
| user_id | UUID (FK → users.id) | `ON DELETE CASCADE` |
| key_value | VARCHAR(64) | unik, format `wapi_xxxxx...` |
| label | VARCHAR(100) | nama key, mis. "Production Key" |
| is_active | BOOLEAN | default `true` |
| request_limit_per_day | INTEGER | kuota harian, default `100` |
| last_used_at | TIMESTAMPTZ | update otomatis tiap dipakai |
| created_at | TIMESTAMPTZ | default `now()` |
| revoked_at | TIMESTAMPTZ | diisi saat key dicabut |

### 3. `cities` — master data kota
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | SERIAL (PK) | auto increment |
| name | VARCHAR(100) | nama kota |
| province | VARCHAR(100) | nama provinsi |
| latitude | DECIMAL(9,6) | koordinat lintang |
| longitude | DECIMAL(9,6) | koordinat bujur |
| elevation_m | INTEGER | ketinggian (meter di atas laut) |
| timezone | VARCHAR(50) | default `Asia/Jakarta` |

*Unik per `(name, province)`. Berisi 10 kota besar Indonesia.*

### 4. `weather_records` — data cuaca harian (data inti yang "dijual")
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | SERIAL (PK) | auto increment |
| city_id | INTEGER (FK → cities.id) | `ON DELETE CASCADE` |
| record_date | DATE | tanggal pencatatan |
| condition | VARCHAR(50) | Cerah, Berawan, Hujan Lebat, dll |
| temp_min_c | DECIMAL(4,1) | suhu minimum (°C) |
| temp_max_c | DECIMAL(4,1) | suhu maksimum (°C) |
| temp_avg_c | DECIMAL(4,1) | suhu rata-rata (°C) |
| humidity_percent | INTEGER | kelembapan, 0–100 |
| wind_speed_kmh | DECIMAL(5,1) | kecepatan angin (km/jam) |
| wind_direction | VARCHAR(5) | N, NE, E, SE, S, SW, W, NW |
| precipitation_mm | DECIMAL(6,1) | curah hujan (mm) |
| uv_index | DECIMAL(3,1) | indeks UV |
| air_quality_index | INTEGER | indeks kualitas udara |
| created_at | TIMESTAMPTZ | default `now()` |

*Unik per `(city_id, record_date)`. Berisi 70 baris (10 kota × 7 hari) — melebihi minimal 50 data.*

### 5. `request_logs` — log tiap pemanggilan API
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGSERIAL (PK) | auto increment |
| api_key_id | UUID (FK → api_keys.id) | `ON DELETE CASCADE` |
| endpoint | VARCHAR(255) | path endpoint yang diakses |
| method | VARCHAR(10) | GET, POST, DELETE, dll |
| status_code | INTEGER | kode respons HTTP |
| ip_address | VARCHAR(45) | IP pemanggil |
| requested_at | TIMESTAMPTZ | default `now()`, dasar kuota harian |

## 🔐 Dua Lapis Autentikasi (sesuai requirement)
| Jenis | Dipakai untuk | Header |
|---|---|---|
| **JWT** | Register/Login/Kelola API Key (dashboard akun) | `Authorization: Bearer <token>` |
| **API Key** | Akses endpoint data cuaca (`/api/v1/*`) | `x-api-key: <key>` |

## 🚀 Menjalankan di Lokal

```bash
git clone <repo-url>
cd weather-saas
npm install
cp .env.example .env
# isi DATABASE_URL (Supabase) dan JWT_SECRET di .env
```

Jalankan migrasi schema di Supabase SQL Editor (isi dari `db/schema.sql`), lalu seed data:

```bash
npm run seed
npm run dev
```

Server berjalan di `http://localhost:3000`.

## ☁️ Deploy ke Vercel

```bash
npm install -g vercel
vercel login
vercel
```

Set environment variables di Vercel dashboard (Settings → Environment Variables):
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`

Lalu `vercel --prod` untuk deploy production.

## 📖 Dokumentasi Endpoint

### Autentikasi (JWT)
| Method | Endpoint | Body | Keterangan |
|---|---|---|---|
| POST | `/api/auth/register` | `full_name, email, password` | Daftar akun baru + auto-generate 1 API key |
| POST | `/api/auth/login` | `email, password` | Login → dapat JWT token |
| GET | `/api/auth/me` | - | Profil akun (butuh JWT) |

### Manajemen API Key (JWT)
| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/keys` | List API key milik akun |
| POST | `/api/keys` | Buat API key baru (`{ "label": "Prod Key" }`) |
| DELETE | `/api/keys/:id` | Cabut API key |
| GET | `/api/keys/usage/stats` | Statistik pemakaian tiap key |

### Data Cuaca (API Key — `x-api-key`)
| Method | Endpoint | Query Params | Keterangan |
|---|---|---|---|
| GET | `/api/v1/cities` | - | Daftar 10 kota tersedia |
| GET | `/api/v1/weather` | `city, from, to, limit` | Data cuaca dengan filter |
| GET | `/api/v1/weather/:cityName/latest` | - | Data terbaru 1 kota |
| GET | `/api/v1/stats/summary` | - | Statistik agregat per kota (avg suhu, curah hujan, dll) |

## 🧪 Contoh Penggunaan (cURL)

**1. Registrasi**
```bash
curl -X POST https://<your-app>.vercel.app/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Budi Santoso","email":"budi@example.com","password":"rahasia123"}'
```
Response berisi `token` (JWT) dan `api_key`.

**2. Ambil data cuaca pakai API key**
```bash
curl https://<your-app>.vercel.app/api/v1/weather?city=Jakarta&limit=5 \
  -H "x-api-key: wapi_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
```

**3. Buat API key baru pakai JWT**
```bash
curl -X POST https://<your-app>.vercel.app/api/keys \
  -H "Authorization: Bearer <jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{"label":"Production Key"}'
```

## 📊 Kompleksitas Data
`weather_records` berisi **70 baris** (10 kota × 7 hari), dengan 12 kolom terukur (suhu min/max/avg, kelembapan, kecepatan & arah angin, curah hujan, indeks UV, indeks kualitas udara) yang dihasilkan dengan pola realistis berdasarkan elevasi kota. Endpoint `/api/v1/stats/summary` melakukan agregasi (AVG, SUM, MODE) lintas tabel — bukan sekadar CRUD flat.

## 📁 Laporan
Lihat folder `docs/` untuk ERD, Use Case Diagram, dan Activity Diagram (userflow) dalam format Mermaid, serta versi PDF di link Google Drive pada laporan submission.

## 📝 Lisensi
MIT
