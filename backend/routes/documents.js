// routes/documents.js  –  upload, retrieve, share with consent
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { query } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router  = Router();
router.use(authenticate);

// Multer storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, 'uploads/'),
  filename:    (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// ── GET /api/documents ───────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { doc_type } = req.query;
    let sql = `SELECT * FROM documents WHERE owner_id=$1`;
    const params = [req.user.id];
    if (doc_type) { sql += ` AND doc_type=$2`; params.push(doc_type); }
    sql += ' ORDER BY created_at DESC';
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/documents  (file upload) ───────────────────────
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const { doc_type, title, tags } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const file_url = `/uploads/${req.file.filename}`;
    const { rows: [doc] } = await query(
      `INSERT INTO documents
         (owner_id, uploaded_by, doc_type, title, file_url, file_size_kb, mime_type, tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.user.id, req.user.id, doc_type, title,
       file_url, Math.round(req.file.size/1024),
       req.file.mimetype, tags ? JSON.parse(tags) : []]
    );
    res.status(201).json(doc);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/documents/:id/share  –  share with consent ─────
router.post('/:id/share', async (req, res) => {
  try {
    const { shared_with, shared_with_org, permission, expires_at } = req.body;
    // Verify owner
    const { rows: [doc] } = await query(
      'SELECT id, owner_id FROM documents WHERE id=$1', [req.params.id]
    );
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (doc.owner_id !== req.user.id)
      return res.status(403).json({ error: 'Not your document' });

    const { rows: [share] } = await query(
      `INSERT INTO document_shares
         (document_id, shared_by, shared_with, shared_with_org, permission, expires_at, consent_given, consent_at)
       VALUES ($1,$2,$3,$4,$5,$6, TRUE, NOW()) RETURNING *`,
      [req.params.id, req.user.id, shared_with || null,
       shared_with_org || null, permission || 'view', expires_at || null]
    );
    res.status(201).json(share);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── DELETE /api/documents/:id/share/:shareId  –  revoke ──────
router.delete('/:id/share/:shareId', async (req, res) => {
  try {
    await query(
      `UPDATE document_shares SET revoked_at=NOW() WHERE id=$1 AND shared_by=$2`,
      [req.params.shareId, req.user.id]
    );
    res.json({ message: 'Access revoked' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── GET /api/documents/shared-with-me ────────────────────────
router.get('/shared-with-me', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT ds.*, d.title, d.doc_type, d.file_url, d.mime_type,
              u.full_name AS shared_by_name
       FROM document_shares ds
       JOIN documents d ON d.id = ds.document_id
       JOIN users u ON u.id = ds.shared_by
       WHERE ds.shared_with=$1
         AND ds.revoked_at IS NULL
         AND (ds.expires_at IS NULL OR ds.expires_at > NOW())
       ORDER BY ds.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
