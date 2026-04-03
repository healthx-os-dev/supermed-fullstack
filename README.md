# 💊 SuperMed — AI-Native Health Operating System

> Full-stack health platform with React frontend, Node.js/Express backend, PostgreSQL database, and Claude AI integration.

---

## 📁 Project Structure

```
supermed/
│
├── frontend/                          ← React + Vite app
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js                 ← Dev server on :3000, proxies /api → :4000
│   └── src/
│       ├── main.jsx                   ← React entry point
│       └── App.jsx                    ← Full application (all pages + components)
│
└── backend/                           ← Node.js + Express API
    ├── server.js                      ← Entry point, middleware, route mounting
    ├── package.json
    ├── .env.example                   ← Copy to .env and fill in credentials
    ├── uploads/                       ← Uploaded files stored here
    ├── db/
    │   ├── pool.js                    ← PostgreSQL connection pool
    │   └── schema.sql                 ← Full DB schema (run once to initialize)
    ├── middleware/
    │   └── auth.js                    ← JWT auth + role-based guards
    └── routes/
        ├── auth.js                    ← Register, Login, /me, profile update
        ├── appointments.js            ← Book, list, update, list doctors
        ├── prescriptions.js           ← Create & fetch EMR prescriptions
        ├── vitals.js                  ← Log & trend health vitals
        ├── documents.js               ← Upload, share (consent), revoke access
        ├── claims.js                  ← Insurance claim lifecycle
        ├── labs.js                    ← Lab orders, sample flow, result upload
        ├── ai.js                      ← All 4 Claude AI endpoints
        └── users.js                   ← Notifications, admin user list
```

---

## 🎨 Design Theme

SuperMed uses a **Deep Violet + Midnight + Gold** colour palette:

| Token         | Hex       | Usage                              |
|---------------|-----------|------------------------------------|
| `violet`      | `#7C3AED` | Primary buttons, accents, links    |
| `violetLight` | `#EDE9FE` | Card backgrounds, tag fills        |
| `gold`        | `#F59E0B` | AI score, CTAs, active indicators  |
| `midnight`    | `#0F0A1E` | Login hero, sidebar background     |
| `darkBg`      | `#1A1030` | Gradient dark surfaces             |
| `navy`        | `#1E1B4B` | Headings, primary text             |
| `bg`          | `#F5F3FF` | Page background                    |

---

## 🚀 Quick Start

### 1. Database

```bash
createdb supermed
psql -U postgres -d supermed -f backend/db/schema.sql
```

### 2. Backend

```bash
cd backend
cp .env.example .env          # Fill in DB credentials, JWT secret, Anthropic API key
npm install
npm run dev                   # Starts on http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                   # Starts on http://localhost:3000
```

The Vite dev server proxies all `/api/*` requests to the backend automatically.

---

## 🔑 Demo Login Accounts

| Role    | Email              | Password  |
|---------|--------------------|-----------|
| Patient | patient@demo.com   | demo123   |
| Doctor  | doctor@demo.com    | demo123   |
| Lab     | lab@demo.com       | demo123   |
| Admin   | admin@demo.com     | demo123   |

---

## 🤖 AI Features (Claude API)

All AI endpoints are in `backend/routes/ai.js` and call `claude-sonnet-4-20250514`.

| Endpoint                      | Role    | Description                                       |
|-------------------------------|---------|---------------------------------------------------|
| `POST /api/ai/chat`           | Patient | Multi-turn health chatbot with patient context    |
| `POST /api/ai/symptom-check`  | Patient | Triage: urgency, conditions, red flags (JSON)     |
| `POST /api/ai/prescription-assist` | Doctor | Drug suggestions + ICD-10 codes              |
| `POST /api/ai/analytics`      | Patient | Health score + vitals insights from DB            |

---

## 📡 Core API Endpoints

### Auth
```
POST   /api/auth/register    Register new user (patient/doctor/lab/admin)
POST   /api/auth/login       Login → JWT token
GET    /api/auth/me          Current user profile (with role-specific data)
PATCH  /api/auth/me          Update profile
```

### Appointments
```
GET    /api/appointments             List my appointments
POST   /api/appointments             Book new appointment
PATCH  /api/appointments/:id/status  Update status
GET    /api/appointments/doctors     List all doctors
```

### Documents (consent-based sharing)
```
GET    /api/documents                   My documents
POST   /api/documents                   Upload file (multipart/form-data)
POST   /api/documents/:id/share         Share with user/org (consent recorded)
DELETE /api/documents/:id/share/:sid    Revoke access
GET    /api/documents/shared-with-me    Documents shared with me
```

### Insurance Claims
```
GET    /api/claims              My claims
POST   /api/claims              File new claim
PATCH  /api/claims/:id/status   Update status (admin/insurer)
GET    /api/claims/:id          Claim details
```

### Lab Orders
```
GET    /api/labs         My orders (filtered by role)
POST   /api/labs         Doctor creates lab order
PATCH  /api/labs/:id     Lab updates status / uploads result
```

---

## 🗄️ Database Tables

| Table                    | Purpose                                              |
|--------------------------|------------------------------------------------------|
| `users`                  | All users (patient, doctor, lab, admin)              |
| `doctor_profiles`        | Specialization, fees, availability                   |
| `patient_profiles`       | DOB, blood group, allergies, ABHA ID                 |
| `appointments`           | Bookings — in-person, video, phone                   |
| `prescriptions`          | EMR: diagnosis, ICD-10 codes, follow-up              |
| `prescription_medications`| Drugs per prescription                              |
| `vitals`                 | HR, BP, glucose, SpO2, weight (time-series)          |
| `documents`              | Uploaded files (reports, insurance, imaging, etc.)   |
| `document_shares`        | Consent-based sharing with expiry & revoke support   |
| `insurance_claims`       | Full lifecycle: draft → submitted → settled          |
| `lab_orders`             | Doctor orders → lab collects → uploads results       |
| `ai_sessions`            | AI conversation sessions                             |
| `ai_messages`            | Full chat history stored in DB                       |
| `notifications`          | In-app user notifications                            |

---

## 🔐 Security

- Passwords: **bcrypt** (cost factor 12)
- Auth: **JWT** (7-day expiry), refresh pattern via re-login
- Guards: role-based middleware (`requireRole('doctor')` etc.)
- Uploads: **multer** disk storage, 20MB limit
- Rate limiting: 200 req/15min (all), 20 req/15min (auth)
- Headers: **helmet.js** (XSS, HSTS, CSP, etc.)
- Document sharing: explicit consent recorded with `consent_at` timestamp; revocable anytime

---

## 🏗️ Extending

| Feature            | Where                                            |
|--------------------|--------------------------------------------------|
| WhatsApp alerts    | After appointment status change in `routes/appointments.js` (Twilio/WATI) |
| S3 file storage    | Replace multer disk in `routes/documents.js`     |
| Video consult      | Daily.co SDK — `meet_link` field already in `appointments` table |
| ABHA verification  | NHA Sandbox API in `routes/auth.js`              |
| Push notifications | Firebase FCM in `routes/users.js`                |
| Payments           | Razorpay in new `routes/payments.js`             |
| Email reminders    | NodeMailer / SendGrid cron job                   |
