// routes/appointments.js
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/appointments  – list for current user
router.get('/', async (req, res) => {
  try {
    const isDoctor = req.user.role === 'doctor';
    const field    = isDoctor ? 'a.doctor_id' : 'a.patient_id';
    const { rows } = await query(
      `SELECT a.*,
              p.full_name AS patient_name, p.phone AS patient_phone,
              d.full_name AS doctor_name,
              dp.specialization, dp.consultation_fee
       FROM appointments a
       JOIN users p ON p.id = a.patient_id
       JOIN users d ON d.id = a.doctor_id
       LEFT JOIN doctor_profiles dp ON dp.user_id = a.doctor_id
       WHERE ${field} = $1
       ORDER BY a.scheduled_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/appointments  – book
router.post('/', requireRole('patient','admin'), async (req, res) => {
  try {
    const { doctor_id, scheduled_at, type, chief_complaint, duration_min } = req.body;
    const { rows: [apt] } = await query(
      `INSERT INTO appointments
         (patient_id, doctor_id, scheduled_at, type, chief_complaint, duration_min)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [req.user.id, doctor_id, scheduled_at, type || 'in-person', chief_complaint, duration_min || 30]
    );
    res.status(201).json(apt);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/appointments/:id/status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, notes, meet_link } = req.body;
    const { rows: [apt] } = await query(
      `UPDATE appointments SET status=$1, notes=$2, meet_link=$3 WHERE id=$4 RETURNING *`,
      [status, notes, meet_link, req.params.id]
    );
    res.json(apt);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/appointments/doctors  – list all doctors for booking
router.get('/doctors', async (req, res) => {
  try {
    const { specialization } = req.query;
    let sql = `SELECT u.id, u.full_name, u.email, u.avatar_url,
                      dp.specialization, dp.hospital_name, dp.consultation_fee,
                      dp.experience_years, dp.available_from, dp.available_to
               FROM users u
               JOIN doctor_profiles dp ON dp.user_id = u.id
               WHERE u.role='doctor' AND u.is_active=true`;
    const params = [];
    if (specialization) { sql += ` AND dp.specialization ILIKE $1`; params.push(`%${specialization}%`); }
    sql += ' ORDER BY dp.experience_years DESC';
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
