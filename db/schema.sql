-- ============================================================
-- WEATHER & CLIMATE DATA API - DATABASE SCHEMA
-- PostgreSQL / Supabase
-- ============================================================

-- Extension untuk UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. TABEL USERS
-- Menyimpan data akun pengguna platform (untuk login JWT)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    plan VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. TABEL API_KEYS
-- Menyimpan API key milik tiap user, untuk otentikasi ke endpoint data
-- ============================================================
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key_value VARCHAR(64) UNIQUE NOT NULL,
    label VARCHAR(100) NOT NULL DEFAULT 'Default Key',
    is_active BOOLEAN NOT NULL DEFAULT true,
    request_limit_per_day INTEGER NOT NULL DEFAULT 100,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at TIMESTAMPTZ
);

CREATE INDEX idx_api_keys_key_value ON api_keys(key_value);
CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);

-- ============================================================
-- 3. TABEL CITIES
-- Master data kota (referensi lokasi untuk data cuaca)
-- ============================================================
CREATE TABLE IF NOT EXISTS cities (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    province VARCHAR(100) NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    elevation_m INTEGER,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Jakarta',
    UNIQUE(name, province)
);

-- ============================================================
-- 4. TABEL WEATHER_RECORDS
-- Data inti (>=50 baris) - catatan cuaca harian per kota
-- Ini adalah data yang "dijual"/diberikan lewat API key
-- ============================================================
CREATE TABLE IF NOT EXISTS weather_records (
    id SERIAL PRIMARY KEY,
    city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    condition VARCHAR(50) NOT NULL, -- cerah, berawan, hujan ringan, hujan lebat, badai, kabut
    temp_min_c DECIMAL(4,1) NOT NULL,
    temp_max_c DECIMAL(4,1) NOT NULL,
    temp_avg_c DECIMAL(4,1) NOT NULL,
    humidity_percent INTEGER NOT NULL CHECK (humidity_percent BETWEEN 0 AND 100),
    wind_speed_kmh DECIMAL(5,1) NOT NULL,
    wind_direction VARCHAR(5) NOT NULL, -- N, NE, E, SE, S, SW, W, NW
    precipitation_mm DECIMAL(6,1) NOT NULL DEFAULT 0,
    uv_index DECIMAL(3,1),
    air_quality_index INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(city_id, record_date)
);

CREATE INDEX idx_weather_city_date ON weather_records(city_id, record_date);

-- ============================================================
-- 5. TABEL REQUEST_LOGS
-- Log setiap pemanggilan API (untuk rate limiting & analytics/laporan usage)
-- ============================================================
CREATE TABLE IF NOT EXISTS request_logs (
    id BIGSERIAL PRIMARY KEY,
    api_key_id UUID NOT NULL REFERENCES api_keys(id) ON DELETE CASCADE,
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER NOT NULL,
    ip_address VARCHAR(45),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_request_logs_api_key ON request_logs(api_key_id);
CREATE INDEX idx_request_logs_requested_at ON request_logs(requested_at);

-- ============================================================
-- TRIGGER: auto-update updated_at pada users
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();