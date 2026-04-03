// routes/vitals.js
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/vitals  – patient's own vitals history
router.get('/', async (req, res) => {
  try {
    const patientId = req.query.patient_id || req.user.id;
    const limit = parseInt(req.query.limit) || 30;
    const { rows } = await query(
      `SELECT * FROM vitals WHERE patient_id=$1
       ORDER BY recorded_at DESC LIMIT $2`, [patientId, limit]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/vitals
router.post('/', async (req, res) => {
  try {
    const { heart_rate, systolic_bp, diastolic_bp, blood_glucose,
            spo2, temperature, weight_kg, notes } = req.body;
    const { rows: [v] } = await query(
      `INSERT INTO vitals
         (patient_id, heart_rate, systolic_bp, diastolic_bp,
          blood_glucose, spo2, temperature, weight_kg, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user.id, heart_rate, systolic_bp, diastolic_bp,
       blood_glucose, spo2, temperature, weight_kg, notes]
    );
    res.status(201).json(v);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/vitals/summary  – latest reading per type
router.get('/summary', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT DISTINCT ON (1)
         'heart_rate' AS metric, heart_rate::text AS value, recorded_at
       FROM vitals WHERE patient_id=$1 AND heart_rate IS NOT NULL
       UNION ALL
       SELECT DISTINCT ON (1)
         'blood_pressure', CONCAT(systolic_bp,'/',diastolic_bp), recorded_at
       FROM vitals WHERE patient_id=$1 AND systolic_bp IS NOT NULL
       UNION ALL
       SELECT DISTINCT ON (1)
         'blood_glucose', blood_glucose::text, recorded_at
       FROM vitals WHERE patient_id=$1 AND blood_glucose IS NOT NULL
       ORDER BY recorded_at DESC`, [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
