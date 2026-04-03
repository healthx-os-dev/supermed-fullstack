-- ============================================================
--  EKA CARE  –  PostgreSQL Schema
-- ============================================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS  (doctors, patients, lab_staff, admin)
-- ============================================================
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          VARCHAR(20) NOT NULL CHECK (role IN ('patient','doctor','lab','admin')),
  full_name     VARCHAR(255) NOT NULL,
  phone         VARCHAR(20),
  avatar_url    TEXT,
  is_verified   BOOLEAN DEFAULT FALSE,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DOCTOR PROFILES
-- ============================================================
CREATE TABLE doctor_profiles (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  specialization   VARCHAR(100),
  license_number   VARCHAR(100) UNIQUE,
  hospital_name    VARCHAR(255),
  experience_years INT DEFAULT 0,
  consultation_fee NUMERIC(10,2) DEFAULT 0,
  bio              TEXT,
  available_from   TIME,
  available_to     TIME,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PATIENT PROFILES
-- ============================================================
CREATE TABLE patient_profiles (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  dob           DATE,
  gender        VARCHAR(10) CHECK (gender IN ('male','female','other')),
  blood_group   VARCHAR(5),
  height_cm     NUMERIC(5,2),
  weight_kg     NUMERIC(5,2),
  allergies     TEXT[],
  chronic_conds TEXT[],
  abha_id       VARCHAR(50) UNIQUE,
  insurance_id  VARCHAR(100),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- APPOINTMENTS
-- ============================================================
CREATE TABLE appointments (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id   UUID REFERENCES users(id) ON DELETE CASCADE,
  doctor_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_min INT DEFAULT 30,
  type         VARCHAR(20) DEFAULT 'in-person' CHECK (type IN ('in-person','video','phone')),
  status       VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  chief_complaint TEXT,
  notes        TEXT,
  meet_link    TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- EMR / PRESCRIPTIONS
-- ============================================================
CREATE TABLE prescriptions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_id  UUID REFERENCES appointments(id),
  patient_id      UUID REFERENCES users(id) ON DELETE CASCADE,
  doctor_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  diagnosis       TEXT NOT NULL,
  icd10_codes     TEXT[],
  symptoms        TEXT[],
  notes           TEXT,
  follow_up_date  DATE,
  ai_suggestions  JSONB,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE prescription_medications (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_id UUID REFERENCES prescriptions(id) ON DELETE CASCADE,
  drug_name       VARCHAR(255) NOT NULL,
  dosage          VARCHAR(100),
  frequency       VARCHAR(100),
  duration_days   INT,
  instructions    TEXT
);

-- ============================================================
-- VITALS / HEALTH RECORDS
-- ============================================================
CREATE TABLE vitals (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id  UUID REFERENCES users(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  heart_rate  INT,
  systolic_bp INT,
  diastolic_bp INT,
  blood_glucose NUMERIC(6,2),
  spo2        INT,
  temperature NUMERIC(4,1),
  weight_kg   NUMERIC(5,2),
  notes       TEXT
);

-- ============================================================
-- DOCUMENTS  (reports, insurance, previous records)
-- ============================================================
CREATE TABLE documents (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  uploaded_by  UUID REFERENCES users(id),
  doc_type     VARCHAR(30) NOT NULL CHECK (doc_type IN (
                 'lab_report','prescription','imaging','insurance_policy',
                 'insurance_claim','discharge_summary','vaccination','other')),
  title        VARCHAR(255) NOT NULL,
  file_url     TEXT NOT NULL,
  file_size_kb INT,
  mime_type    VARCHAR(100),
  tags         TEXT[],
  ai_summary   TEXT,
  is_verified  BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DOCUMENT SHARING  (consent-based)
-- ============================================================
CREATE TABLE document_shares (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id  UUID REFERENCES documents(id) ON DELETE CASCADE,
  shared_by    UUID REFERENCES users(id),
  shared_with  UUID REFERENCES users(id),
  shared_with_org VARCHAR(255),   -- lab or hospital name
  permission   VARCHAR(20) DEFAULT 'view' CHECK (permission IN ('view','download')),
  expires_at   TIMESTAMPTZ,
  consent_given BOOLEAN DEFAULT FALSE,
  consent_at   TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  access_token TEXT UNIQUE DEFAULT encode(gen_random_bytes(32),'hex'),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INSURANCE CLAIMS
-- ============================================================
CREATE TABLE insurance_claims (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id      UUID REFERENCES users(id) ON DELETE CASCADE,
  policy_document UUID REFERENCES documents(id),
  claim_number    VARCHAR(100) UNIQUE,
  insurer_name    VARCHAR(255),
  hospital_name   VARCHAR(255),
  admission_date  DATE,
  discharge_date  DATE,
  claimed_amount  NUMERIC(12,2),
  approved_amount NUMERIC(12,2),
  status          VARCHAR(30) DEFAULT 'draft' CHECK (status IN (
                    'draft','submitted','under_review','approved','rejected','settled')),
  rejection_reason TEXT,
  settlement_date  DATE,
  documents        UUID[],
  notes            TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- LAB ORDERS
-- ============================================================
CREATE TABLE lab_orders (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  doctor_id     UUID REFERENCES users(id),
  lab_user_id   UUID REFERENCES users(id),
  tests         TEXT[] NOT NULL,
  status        VARCHAR(20) DEFAULT 'ordered' CHECK (status IN (
                  'ordered','sample_collected','processing','completed','cancelled')),
  notes         TEXT,
  ordered_at    TIMESTAMPTZ DEFAULT NOW(),
  completed_at  TIMESTAMPTZ,
  result_doc_id UUID REFERENCES documents(id)
);

-- ============================================================
-- AI CHAT SESSIONS
-- ============================================================
CREATE TABLE ai_sessions (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  session_type VARCHAR(20) DEFAULT 'chatbot' CHECK (session_type IN (
                 'chatbot','symptom_check','prescription_assist','analytics')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ai_messages (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID REFERENCES ai_sessions(id) ON DELETE CASCADE,
  role       VARCHAR(10) CHECK (role IN ('user','assistant')),
  content    TEXT NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(50),
  title      VARCHAR(255),
  body       TEXT,
  is_read    BOOLEAN DEFAULT FALSE,
  data       JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_appointments_patient   ON appointments(patient_id);
CREATE INDEX idx_appointments_doctor    ON appointments(doctor_id);
CREATE INDEX idx_appointments_scheduled ON appointments(scheduled_at);
CREATE INDEX idx_prescriptions_patient  ON prescriptions(patient_id);
CREATE INDEX idx_vitals_patient         ON vitals(patient_id, recorded_at DESC);
CREATE INDEX idx_documents_owner        ON documents(owner_id, doc_type);
CREATE INDEX idx_doc_shares_document    ON document_shares(document_id);
CREATE INDEX idx_doc_shares_shared_with ON document_shares(shared_with);
CREATE INDEX idx_ai_messages_session    ON ai_messages(session_id, created_at);
CREATE INDEX idx_claims_patient         ON insurance_claims(patient_id);
CREATE INDEX idx_notifications_user     ON notifications(user_id, is_read);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated         BEFORE UPDATE ON users             FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_claims_updated        BEFORE UPDATE ON insurance_claims  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
