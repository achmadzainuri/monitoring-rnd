-- ============================================================================
-- R&D PROJECT MONITORING v8.0 - SUPABASE SCHEMA & MIGRATION SCRIPT
-- ============================================================================

-- 1. Tabel Users (Autentikasi Custom Hashed + Role Admin/PIC)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'PIC', -- 'ADMIN' atau 'PIC'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabel Projects (Pemisahan NPD vs Technical Service + Judul & Detail Terpisah)
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_code TEXT UNIQUE NOT NULL,
    divisi_kategori TEXT NOT NULL DEFAULT 'NPD', -- 'NPD' atau 'TS'
    category_detail TEXT NOT NULL, -- Kategori di LIST DETAIL (misal: Spinning, Weaving, Dyeing, New Fabric)
    title TEXT NOT NULL,
    detail TEXT,
    pic_utama TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'To-Do', -- 'To-Do', 'In Progress', 'Hold', 'Done'
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    target_date DATE NOT NULL,
    completed_date DATE,
    -- Kolom Khusus Technical Service (TS) - Ketidaksesuaian Produksi vs Standar NPD
    ts_area_mesin TEXT,
    ts_jenis_defect TEXT,
    ts_ref_standar_npd TEXT,
    ts_capa TEXT,
    -- Audit Trail
    created_by TEXT,
    updated_by TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Project Logs (Riwayat Tahapan, PIC Tahapan, & Final Done Trigger)
CREATE TABLE IF NOT EXISTS project_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    pic_tahapan TEXT NOT NULL,
    stage_status TEXT NOT NULL, -- 'In Progress', 'Hold', 'Done'
    is_final_done BOOLEAN DEFAULT FALSE,
    notes TEXT NOT NULL,
    edited_by TEXT,
    edited_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Script Migrasi Aman Jika Tabel Sudah Ada dari v7.2
ALTER TABLE projects ADD COLUMN IF NOT EXISTS divisi_kategori TEXT DEFAULT 'NPD';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ts_area_mesin TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ts_jenis_defect TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ts_ref_standar_npd TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS ts_capa TEXT;
UPDATE projects SET divisi_kategori = 'NPD' WHERE divisi_kategori IS NULL;

-- Akun Default Admin Awal (Password default: admin123 - SHA-256)
INSERT INTO users (username, full_name, password_hash, role)
VALUES ('admin', 'Administrator R&D', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', 'ADMIN')
ON CONFLICT (username) DO NOTHING;
