// routes/ai.js  –  All AI-powered endpoints via Claude API
import { Router } from 'express';
import { query } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

const CLAUDE_API = 'https://api.anthropic.com/v1/messages';
const MODEL      = 'claude-sonnet-4-20250514';

// ── Shared Claude call helper ────────────────────────────────
async function callClaude(system, messages, max_tokens = 1000) {
  const res = await fetch(CLAUDE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens, system, messages })
  });
  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
  const data = await res.json();
  return data.content.map(b => b.text || '').join('');
}

// ── POST /api/ai/chat  –  Patient health chatbot ─────────────
router.post('/chat', async (req, res) => {
  try {
    const { message, session_id, history = [] } = req.body;

    // Get/create session
    let sid = session_id;
    if (!sid) {
      const { rows: [s] } = await query(
        `INSERT INTO ai_sessions (user_id, session_type) VALUES ($1,'chatbot') RETURNING id`,
        [req.user.id]
      );
      sid = s.id;
    }

    // Get patient profile context
    const { rows: [profile] } = await query(
      `SELECT pp.dob, pp.gender, pp.blood_group, pp.allergies, pp.chronic_conds
       FROM patient_profiles pp WHERE pp.user_id=$1`, [req.user.id]
    );

    const system = `You are EkaBot, an AI health assistant for Eka Care — India's leading digital health platform.
You help patients understand their health, explain medical terms, guide them on appointments, and provide general wellness advice.

Patient context: ${profile ? JSON.stringify(profile) : 'Unknown'}

IMPORTANT RULES:
- Always recommend consulting a licensed doctor for diagnosis or treatment decisions
- Never prescribe medications
- Be empathetic, clear, and concise
- Respond in the same language the user writes in (Hindi/English/regional)
- Format responses clearly with bullet points when listing symptoms or advice`;

    const messages = [
      ...history.map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: message }
    ];

    const reply = await callClaude(system, messages, 800);

    // Persist messages
    await query(
      `INSERT INTO ai_messages (session_id, role, content) VALUES ($1,'user',$2),($1,'assistant',$3)`,
      [sid, message, reply]
    );

    res.json({ session_id: sid, reply });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/ai/symptom-check ───────────────────────────────
router.post('/symptom-check', async (req, res) => {
  try {
    const { symptoms, duration, age, gender } = req.body;

    const { rows: [s] } = await query(
      `INSERT INTO ai_sessions (user_id, session_type) VALUES ($1,'symptom_check') RETURNING id`,
      [req.user.id]
    );

    const system = `You are a clinical AI triage assistant for Eka Care.
Analyze symptoms and provide a structured JSON response ONLY with this exact format:
{
  "possible_conditions": [{"name": "string", "likelihood": "high|medium|low", "description": "string"}],
  "urgency": "emergency|urgent|routine|self-care",
  "urgency_reason": "string",
  "recommended_specialist": "string",
  "self_care_tips": ["string"],
  "red_flags": ["string"],
  "disclaimer": "string"
}
Do NOT include any text outside the JSON.`;

    const userMsg = `Symptoms: ${symptoms.join(', ')}. Duration: ${duration}. Age: ${age}. Gender: ${gender}.`;
    const raw = await callClaude(system, [{ role: 'user', content: userMsg }], 1000);

    let result;
    try { result = JSON.parse(raw.replace(/```json|```/g, '').trim()); }
    catch { result = { raw_response: raw }; }

    await query(
      `INSERT INTO ai_messages (session_id, role, content, metadata)
       VALUES ($1,'user',$2,NULL), ($1,'assistant',$3,$4)`,
      [s.id, userMsg, raw, JSON.stringify(result)]
    );

    res.json({ session_id: s.id, result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/ai/prescription-assist ─────────────────────────
router.post('/prescription-assist', async (req, res) => {
  try {
    const { diagnosis, symptoms, patient_age, patient_weight,
            allergies, existing_medications } = req.body;

    const system = `You are a clinical decision support AI for Eka Care, assisting licensed doctors.
Return ONLY a JSON object:
{
  "suggested_medications": [{"drug_name": "string", "dosage": "string", "frequency": "string", "duration": "string", "notes": "string"}],
  "icd10_codes": [{"code": "string", "description": "string"}],
  "investigations": ["string"],
  "lifestyle_advice": ["string"],
  "follow_up": "string",
  "contraindications_noted": ["string"],
  "disclaimer": "string"
}`;

    const userMsg = `Diagnosis: ${diagnosis}
Symptoms: ${(symptoms || []).join(', ')}
Patient age: ${patient_age}, weight: ${patient_weight}kg
Allergies: ${(allergies || []).join(', ') || 'None known'}
Current medications: ${(existing_medications || []).join(', ') || 'None'}`;

    const raw = await callClaude(system, [{ role: 'user', content: userMsg }], 1000);
    let result;
    try { result = JSON.parse(raw.replace(/```json|```/g, '').trim()); }
    catch { result = { raw_response: raw }; }

    res.json({ result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── POST /api/ai/analytics ────────────────────────────────────
router.post('/analytics', async (req, res) => {
  try {
    // Pull last 30 vitals
    const { rows: vitals } = await query(
      `SELECT heart_rate, systolic_bp, diastolic_bp, blood_glucose,
              spo2, weight_kg, recorded_at
       FROM vitals WHERE patient_id=$1
       ORDER BY recorded_at DESC LIMIT 30`, [req.user.id]
    );

    const { rows: [profile] } = await query(
      `SELECT pp.dob, pp.gender, pp.chronic_conds, pp.allergies, pp.blood_group
       FROM patient_profiles pp WHERE pp.user_id=$1`, [req.user.id]
    );

    const system = `You are a health analytics AI for Eka Care. Analyze patient vitals trends and return JSON ONLY:
{
  "overall_health_score": 0-100,
  "trend_summary": "string",
  "insights": [{"metric": "string", "status": "normal|warning|critical", "message": "string"}],
  "recommendations": ["string"],
  "alerts": ["string"]
}`;

    const userMsg = `Patient profile: ${JSON.stringify(profile)}
Vitals history (most recent first): ${JSON.stringify(vitals)}`;

    const raw = await callClaude(system, [{ role: 'user', content: userMsg }], 1000);
    let result;
    try { result = JSON.parse(raw.replace(/```json|```/g, '').trim()); }
    catch { result = { raw_response: raw }; }

    res.json({ result, vitals_count: vitals.length });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── GET /api/ai/sessions ──────────────────────────────────────
router.get('/sessions', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT s.*, COUNT(m.id) AS message_count
       FROM ai_sessions s
       LEFT JOIN ai_messages m ON m.session_id = s.id
       WHERE s.user_id=$1 GROUP BY s.id ORDER BY s.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
