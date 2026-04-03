// ============================================================
//  EKA CARE  –  Node.js / Express Backend  (server.js)
// ============================================================
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

// Route imports
import authRoutes         from './routes/auth.js';
import appointmentRoutes  from './routes/appointments.js';
import prescriptionRoutes from './routes/prescriptions.js';
import vitalsRoutes       from './routes/vitals.js';
import documentRoutes     from './routes/documents.js';
import claimsRoutes       from './routes/claims.js';
import labRoutes          from './routes/labs.js';
import aiRoutes           from './routes/ai.js';
import userRoutes         from './routes/users.js';

const app  = express();
const PORT = process.env.PORT || 4000;

// ── Security & Middleware ────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Rate limiter
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 200, message: 'Too many requests' }));
// Stricter on auth
app.use('/api/auth/', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));

// ── Static uploads ───────────────────────────────────────────
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/appointments',  appointmentRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/vitals',        vitalsRoutes);
app.use('/api/documents',     documentRoutes);
app.use('/api/claims',        claimsRoutes);
app.use('/api/labs',          labRoutes);
app.use('/api/ai',            aiRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// ── Global error handler ─────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => console.log(`🚀  Eka Care API running on http://localhost:${PORT}`));
export default app;
