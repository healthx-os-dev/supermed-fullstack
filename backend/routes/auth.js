// routes/auth.js
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { signToken, authenticate } from '../middleware/auth.js';

const router = Router();

// ── POST /api/auth/register ──────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { email, password, full_name, phone, role = 'patient',
            specialization, license_number, hospital_name,
            dob, gender, blood_group, abha_id } = req.body;

    if (!email || !password || !full_name)
      return res.status(400).json({ error: 'email, password and full_name are required' });

    const exists = await query('SELECT id FROM users WHERE email=$1', [email]);
    if (exists.rows.length) return res.status(409).json({ error: 'Email already registered' });

    const password_hash = await bcrypt.hash(password, 12);

    // Insert user
    const { rows: [user] } = await query(
      `INSERT INTO users (email, password_hash, role, full_name, phone)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, email, role, full_name`,
      [email, password_hash, role, full_name, phone]
    );

    // Create role-specific profile
    if (role === 'doctor') {
      await query(
        `INSERT INTO doctor_profiles (user_id, specialization, license_number, hospital_name)
         VALUES ($1,$2,$3,$4)`,
        [user.id, specialization, license_number, hospital_name]
      );
    } else if (role === 'patient') {
      await query(
        `INSERT INTO patient_profiles (user_id, dob, gender, blood_group, abha_id)
         VALUES ($1,$2,$3,$4,$5)`,
        [user.id, dob || null, gender || null, blood_group || null, abha_id || null]
      );
    }

    const token = signToken({ id: user.id, role: user.role });
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/auth/login ─────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const { rows } = await query(
      'SELECT id, email, password_hash, role, full_name, is_active FROM users WHERE email=$1',
      [email]
    );
    const user = rows[0];
    if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signToken({ id: user.id, role: user.role });
    const { password_hash, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/auth/me ─────────────────────────────────────────
router.get('/me', authenticate, async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.email, u.role, u.full_name, u.phone, u.avatar_url,
              dp.specialization, dp.hospital_name, dp.consultation_fee,
              pp.dob, pp.gender, pp.blood_group, pp.abha_id, pp.allergies, pp.chronic_conds
       FROM users u
       LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
       LEFT JOIN patient_profiles pp ON pp.user_id = u.id
       WHERE u.id = $1`, [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH /api/auth/me ───────────────────────────────────────
router.patch('/me', authenticate, async (req, res) => {
  try {
    const { full_name, phone, avatar_url } = req.body;
    await query(
      'UPDATE users SET full_name=$1, phone=$2, avatar_url=$3, updated_at=NOW() WHERE id=$4',
      [full_name, phone, avatar_url, req.user.id]
    );
    res.json({ message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
