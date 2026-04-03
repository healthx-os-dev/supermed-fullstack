// routes/labs.js
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/labs
router.get('/', async (req, res) => {
  try {
    const role = req.user.role;
    let field = role === 'doctor' ? 'lo.doctor_id' :
                role === 'lab'    ? 'lo.lab_user_id' : 'lo.patient_id';
    const { rows } = await query(
      `SELECT lo.*, p.full_name AS patient_name, d.full_name AS doctor_name
       FROM lab_orders lo
       JOIN users p ON p.id = lo.patient_id
       LEFT JOIN users d ON d.id = lo.doctor_id
       WHERE ${field} = $1
       ORDER BY lo.ordered_at DESC`, [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/labs  – doctor orders tests
router.post('/', requireRole('doctor'), async (req, res) => {
  try {
    const { patient_id, tests, notes } = req.body;
    const { rows: [order] } = await query(
      `INSERT INTO lab_orders (patient_id, doctor_id, tests, notes)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [patient_id, req.user.id, tests, notes]
    );
    res.status(201).json(order);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/labs/:id  – lab uploads result
router.patch('/:id', requireRole('lab','admin'), async (req, res) => {
  try {
    const { status, result_doc_id } = req.body;
    const completed = status === 'completed' ? 'NOW()' : 'NULL';
    const { rows: [order] } = await query(
      `UPDATE lab_orders SET status=$1, result_doc_id=$2,
          lab_user_id=$3, completed_at=${completed}
       WHERE id=$4 RETURNING *`,
      [status, result_doc_id, req.user.id, req.params.id]
    );
    res.json(order);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
