// middleware/auth.js
import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';

const SECRET = process.env.JWT_SECRET || 'eka-care-secret-change-in-prod';

// ── Generate tokens ──────────────────────────────────────────
export const signToken = (payload) =>
  jwt.sign(payload, SECRET, { expiresIn: '7d' });

export const signRefreshToken = (payload) =>
  jwt.sign(payload, SECRET, { expiresIn: '30d' });

// ── Verify middleware ────────────────────────────────────────
export const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'No token' });

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, SECRET);

    const { rows } = await query(
      'SELECT id, email, role, full_name, is_active FROM users WHERE id = $1',
      [decoded.id]
    );
    if (!rows[0] || !rows[0].is_active) return res.status(401).json({ error: 'User not found' });

    req.user = rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// ── Role guard ───────────────────────────────────────────────
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role))
    return res.status(403).json({ error: 'Forbidden' });
  next();
};
