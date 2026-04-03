// routes/prescriptions.js
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/prescriptions
router.get('/', async (req, res) => {
  try {
    const isDoctor = req.user.role === 'doctor';
    const field = isDoctor ? 'pr.doctor_id' : 'pr.patient_id';
    const { rows } = await query(
      `SELECT pr.*, d.full_name AS doctor_name, dp.specialization,
              p.full_name AS patient_name,
              json_agg(pm.*) FILTER (WHERE pm.id IS NOT NULL) AS medications
       FROM prescriptions pr
       JOIN users d ON d.id = pr.doctor_id
       JOIN users p ON p.id = pr.patient_id
       LEFT JOIN doctor_profiles dp ON dp.user_id = pr.doctor_id
       LEFT JOIN prescription_medications pm ON pm.prescription_id = pr.id
       WHERE ${field} = $1
       GROUP BY pr.id, d.full_name, dp.specialization, p.full_name
       ORDER BY pr.created_at DESC`, [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/prescriptions
router.post('/', requireRole('doctor'), async (req, res) => {
  try {
    const { appointment_id, patient_id, diagnosis, icd10_codes, symptoms,
            notes, follow_up_date, medications, ai_suggestions } = req.body;
    const { rows: [pr] } = await query(
      `INSERT INTO prescriptions
         (appointment_id, patient_id, doctor_id, diagnosis, icd10_codes,
          symptoms, notes, follow_up_date, ai_suggestions)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [appointment_id, patient_id, req.user.id, diagnosis, icd10_codes,
       symptoms, notes, follow_up_date || null, JSON.stringify(ai_suggestions || {})]
    );
    // Insert medications
    if (medications?.length) {
      for (const m of medications) {
        await query(
          `INSERT INTO prescription_medications
             (prescription_id, drug_name, dosage, frequency, duration_days, instructions)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [pr.id, m.drug_name, m.dosage, m.frequency, m.duration_days, m.instructions]
        );
      }
    }
    res.status(201).json(pr);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
