// routes/claims.js  –  Insurance claim lifecycle
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// GET /api/claims
router.get('/', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT ic.*, d.title AS policy_title
       FROM insurance_claims ic
       LEFT JOIN documents d ON d.id = ic.policy_document
       WHERE ic.patient_id = $1
       ORDER BY ic.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/claims  – create new claim
router.post('/', async (req, res) => {
  try {
    const { policy_document, insurer_name, hospital_name,
            admission_date, discharge_date, claimed_amount,
            documents: docs, notes } = req.body;

    const claim_number = `EKA-${Date.now()}`;
    const { rows: [claim] } = await query(
      `INSERT INTO insurance_claims
         (patient_id, policy_document, claim_number, insurer_name, hospital_name,
          admission_date, discharge_date, claimed_amount, documents, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.user.id, policy_document || null, claim_number, insurer_name,
       hospital_name, admission_date, discharge_date, claimed_amount,
       docs || [], notes]
    );
    res.status(201).json(claim);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/claims/:id/status  – admin/insurer updates
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, approved_amount, rejection_reason, settlement_date } = req.body;
    const { rows: [claim] } = await query(
      `UPDATE insurance_claims
       SET status=$1, approved_amount=$2, rejection_reason=$3,
           settlement_date=$4, updated_at=NOW()
       WHERE id=$5 RETURNING *`,
      [status, approved_amount, rejection_reason, settlement_date, req.params.id]
    );
    res.json(claim);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/claims/:id
router.get('/:id', async (req, res) => {
  try {
    const { rows: [claim] } = await query(
      'SELECT * FROM insurance_claims WHERE id=$1 AND patient_id=$2',
      [req.params.id, req.user.id]
    );
    if (!claim) return res.status(404).json({ error: 'Claim not found' });
    res.json(claim);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
