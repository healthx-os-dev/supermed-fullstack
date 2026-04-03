import { useState, useEffect, useRef } from "react";

// ── SuperMed Design Tokens — Deep Violet + Midnight + Gold ───
const T = {
  // Primary
  violet:      "#7C3AED",
  violetDark:  "#6D28D9",
  violetLight: "#EDE9FE",
  violetMid:   "#8B5CF6",
  // Accent
  gold:        "#F59E0B",
  goldLight:   "#FEF3C7",
  goldDark:    "#D97706",
  // Backgrounds
  midnight:    "#0F0A1E",
  darkBg:      "#1A1030",
  cardDark:    "#231840",
  // Neutrals
  navy:        "#1E1B4B",
  slate:       "#4C4A7A",
  muted:       "#7C7AAA",
  body:        "#2D2B5A",
  bg:          "#F5F3FF",
  white:       "#FFFFFF",
  border:      "#E4E0F8",
  borderDark:  "rgba(255,255,255,0.1)",
  // Status
  error:       "#EF4444",
  warning:     "#F59E0B",
  success:     "#10B981",
  info:        "#3B82F6",
};

// ── Claude API helper ─────────────────────────────────────────
async function callClaude(system, messages, max_tokens = 800) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens, system, messages }),
  });
  if (!res.ok) throw new Error("Claude API error " + res.status);
  const data = await res.json();
  return data.content.map(b => b.text || "").join("");
}

// ── Mock data ─────────────────────────────────────────────────
const delay = ms => new Promise(r => setTimeout(r, ms));
const MOCK = {
  vitalsHistory: Array.from({ length: 14 }, (_, i) => ({
    recorded_at: new Date(Date.now() - i * 86400000).toISOString(),
    heart_rate:    70 + Math.round(Math.random() * 15),
    systolic_bp:   115 + Math.round(Math.random() * 20),
    diastolic_bp:  75 + Math.round(Math.random() * 10),
    blood_glucose: 90 + Math.round(Math.random() * 25),
    spo2:          96 + Math.round(Math.random() * 3),
    weight_kg:     +(72 + Math.random() * 2 - 1).toFixed(1),
  })),
  patients: [
    { id:"p1", name:"Ravi Kumar",   age:38, gender:"Male",   blood:"O+",  phone:"9876543210", allergies:["Penicillin"], chronic:["Hypertension"], lastVisit:"2026-03-20" },
    { id:"p2", name:"Priya Nair",   age:29, gender:"Female", blood:"A+",  phone:"9876543211", allergies:[],             chronic:[],               lastVisit:"2026-03-15" },
    { id:"p3", name:"Suresh Babu",  age:55, gender:"Male",   blood:"B+",  phone:"9876543212", allergies:["Sulfa"],      chronic:["Diabetes","Hypertension"], lastVisit:"2026-02-28" },
    { id:"p4", name:"Anita Singh",  age:42, gender:"Female", blood:"AB-", phone:"9876543213", allergies:[],             chronic:["Asthma"],       lastVisit:"2026-03-22" },
  ],
  appointments: [
    { id:"a1", patient_id:"p1", patient_name:"Ravi Kumar",  doctor_name:"Dr. Ananya Sharma", scheduled_at:"2026-04-02T09:00:00", status:"confirmed",  type:"in-person", chief_complaint:"Follow-up BP",      token:1, specialization:"Cardiologist" },
    { id:"a2", patient_id:"p2", patient_name:"Priya Nair",  doctor_name:"Dr. Ananya Sharma", scheduled_at:"2026-04-02T09:30:00", status:"confirmed",  type:"in-person", chief_complaint:"Skin allergy",      token:2, specialization:"Cardiologist" },
    { id:"a3", patient_id:"p3", patient_name:"Suresh Babu", doctor_name:"Dr. Ananya Sharma", scheduled_at:"2026-04-02T10:00:00", status:"pending",    type:"video",     chief_complaint:"Diabetes review",   token:3, specialization:"Cardiologist" },
    { id:"a4", patient_id:"p4", patient_name:"Anita Singh", doctor_name:"Dr. Ananya Sharma", scheduled_at:"2026-04-05T11:00:00", status:"pending",    type:"in-person", chief_complaint:"Breathing trouble", token:4, specialization:"Cardiologist" },
    { id:"a5", patient_id:"p1", patient_name:"Ravi Kumar",  doctor_name:"Dr. Ananya Sharma", scheduled_at:"2026-03-20T10:00:00", status:"completed",  type:"in-person", chief_complaint:"Chest pain",        token:5, specialization:"Cardiologist" },
  ],
  prescriptions: [
    { id:"pr1", patient_name:"Ravi Kumar",  diagnosis:"Hypertension Stage 1",    icd10:["I10"],  created_at:"2026-03-20", follow_up:"2026-04-20", meds:[{drug:"Amlodipine",dose:"5mg",freq:"Once daily",days:30},{drug:"Losartan",dose:"50mg",freq:"Once daily",days:30}] },
    { id:"pr2", patient_name:"Suresh Babu", diagnosis:"Type 2 Diabetes Mellitus",icd10:["E11.9"],created_at:"2026-03-01", follow_up:"2026-06-01", meds:[{drug:"Metformin",dose:"500mg",freq:"Twice daily",days:90},{drug:"Glimepiride",dose:"1mg",freq:"Once daily",days:90}] },
  ],
  labOrders: [
    { id:"l1", patient_name:"Ravi Kumar",  doctor_name:"Dr. Ananya Sharma", tests:["CBC","Lipid Profile","HbA1c"],         status:"ordered",           ordered_at:"2026-04-01", patient_phone:"9876543210" },
    { id:"l2", patient_name:"Suresh Babu", doctor_name:"Dr. Ananya Sharma", tests:["FBS","PPBS","HbA1c","Creatinine"],     status:"sample_collected",  ordered_at:"2026-03-30", patient_phone:"9876543212" },
    { id:"l3", patient_name:"Priya Nair",  doctor_name:"Dr. Meera Patel",   tests:["Thyroid Profile","CBC"],               status:"processing",        ordered_at:"2026-03-29", patient_phone:"9876543211" },
    { id:"l4", patient_name:"Anita Singh", doctor_name:"Dr. Suresh Rao",    tests:["Spirometry","Chest X-Ray"],            status:"completed",         ordered_at:"2026-03-25", patient_phone:"9876543213" },
  ],
  documents: [
    { id:"d1", title:"CBC Blood Test Report",       type:"lab_report",         date:"2026-03-15", shared_with:["Dr. Ananya Sharma"], tags:["blood","CBC"]   },
    { id:"d2", title:"Star Health Policy 2026",     type:"insurance_policy",   date:"2026-01-01", shared_with:[],                    tags:["insurance"]     },
    { id:"d3", title:"Chest X-Ray – Apollo",        type:"imaging",            date:"2026-03-20", shared_with:["Apollo Lab"],         tags:["xray"]          },
    { id:"d4", title:"Discharge Summary Feb 2026",  type:"discharge_summary",  date:"2026-02-10", shared_with:[],                    tags:[]                },
  ],
  claims: [
    { id:"c1", number:"SPM-1711234567", insurer:"Star Health Insurance", hospital:"Apollo Hospitals", admitted:"2026-02-05", discharged:"2026-02-08", claimed:85000, approved:72000, status:"settled",      settled:"2026-02-25" },
    { id:"c2", number:"SPM-1712345678", insurer:"HDFC Ergo",             hospital:"Fortis Malar",     admitted:"2026-03-18", discharged:"2026-03-20", claimed:45000, approved:null,  status:"under_review" },
  ],
  users: [
    { id:"u1", name:"Ravi Kumar",         email:"ravi@email.com",   role:"patient", phone:"9876543210", active:true,  joined:"2025-06-01" },
    { id:"u2", name:"Dr. Ananya Sharma",  email:"doctor@email.com", role:"doctor",  phone:"9876500001", active:true,  joined:"2025-01-15" },
    { id:"u3", name:"LabCorp Staff",      email:"lab@email.com",    role:"lab",     phone:"9876500002", active:true,  joined:"2025-03-01" },
    { id:"u4", name:"Priya Nair",         email:"priya@email.com",  role:"patient", phone:"9876543211", active:true,  joined:"2025-08-10" },
    { id:"u5", name:"Suresh Babu",        email:"suresh@email.com", role:"patient", phone:"9876543212", active:false, joined:"2025-05-22" },
  ],
};

// ── Shared UI ─────────────────────────────────────────────────
const Badge = ({ status }) => {
  const m = {
    confirmed:       { bg:"#D1FAE5", c:"#065F46", l:"Confirmed"       },
    pending:         { bg:"#FEF9C3", c:"#92400E", l:"Pending"         },
    completed:       { bg:T.violetLight, c:T.violetDark, l:"Completed"},
    cancelled:       { bg:"#FEE2E2", c:"#991B1B", l:"Cancelled"       },
    settled:         { bg:"#D1FAE5", c:"#065F46", l:"Settled"         },
    approved:        { bg:"#D1FAE5", c:"#065F46", l:"Approved"        },
    under_review:    { bg:"#FEF9C3", c:"#92400E", l:"Under Review"    },
    submitted:       { bg:"#DBEAFE", c:"#1E40AF", l:"Submitted"       },
    rejected:        { bg:"#FEE2E2", c:"#991B1B", l:"Rejected"        },
    draft:           { bg:"#F3F4F6", c:"#374151", l:"Draft"           },
    ordered:         { bg:"#DBEAFE", c:"#1E40AF", l:"Ordered"         },
    sample_collected:{ bg:"#FEF9C3", c:"#92400E", l:"Sample Collected"},
    processing:      { bg:T.violetLight, c:T.violetDark, l:"Processing"},
    active:          { bg:"#D1FAE5", c:"#065F46", l:"Active"          },
    inactive:        { bg:"#F3F4F6", c:"#374151", l:"Inactive"        },
  };
  const s = m[status] || { bg:"#F3F4F6", c:"#374151", l:status };
  return <span style={{ background:s.bg, color:s.c, fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, letterSpacing:.4 }}>{s.l}</span>;
};

const Card = ({ children, style = {}, dark = false }) => (
  <div style={{
    background: dark ? T.cardDark : T.white,
    border: `1px solid ${dark ? T.borderDark : T.border}`,
    borderRadius: 16,
    padding: 24,
    ...style,
  }}>
    {children}
  </div>
);

const Btn = ({ children, variant = "primary", onClick, style = {}, disabled, size = "md" }) => {
  const sz = { sm:{padding:"7px 14px",fontSize:12}, md:{padding:"10px 20px",fontSize:14}, lg:{padding:"13px 30px",fontSize:15} };
  const v = {
    primary: { background:`linear-gradient(135deg,${T.violet},${T.violetMid})`, color:"#fff", border:"none", boxShadow:`0 4px 14px ${T.violet}40` },
    ghost:   { background:"transparent", border:`1px solid ${T.border}`, color:T.slate },
    danger:  { background:"#FEE2E2", color:"#991B1B", border:"none" },
    gold:    { background:`linear-gradient(135deg,${T.gold},${T.goldDark})`, color:"#fff", border:"none", boxShadow:`0 4px 14px ${T.gold}50` },
    dark:    { background:T.midnight, color:"#fff", border:"none" },
    outline: { background:"transparent", border:`1px solid ${T.violet}`, color:T.violet },
  };
  return (
    <button
      style={{ ...sz[size], borderRadius:10, fontWeight:600, cursor:disabled?"not-allowed":"pointer", transition:"all .2s", opacity:disabled?.55:1, fontFamily:"inherit", ...v[variant], ...style }}
      onClick={onClick} disabled={disabled}
    >{children}</button>
  );
};

const Input = ({ label, error, ...props }) => (
  <div style={{ marginBottom:16 }}>
    {label && <label style={{ fontSize:13, fontWeight:600, color:T.slate, display:"block", marginBottom:6 }}>{label}</label>}
    <input style={{ width:"100%", padding:"10px 14px", border:`1px solid ${error?T.error:T.border}`, borderRadius:10, fontSize:14, color:T.body, fontFamily:"inherit", outline:"none", boxSizing:"border-box", background:"#FDFCFF" }} {...props} />
    {error && <div style={{ color:T.error, fontSize:12, marginTop:4 }}>{error}</div>}
  </div>
);

const Select = ({ label, children, ...props }) => (
  <div style={{ marginBottom:16 }}>
    {label && <label style={{ fontSize:13, fontWeight:600, color:T.slate, display:"block", marginBottom:6 }}>{label}</label>}
    <select style={{ width:"100%", padding:"10px 14px", border:`1px solid ${T.border}`, borderRadius:10, fontSize:14, fontFamily:"inherit", color:T.body, outline:"none", boxSizing:"border-box", background:"#FDFCFF" }} {...props}>{children}</select>
  </div>
);

const Loader = () => (
  <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:200 }}>
    <div style={{ width:40, height:40, borderRadius:"50%", border:`3px solid ${T.violetLight}`, borderTop:`3px solid ${T.violet}`, animation:"spin 1s linear infinite" }} />
  </div>
);

const StatCard = ({ icon, label, value, sub, color = T.violet }) => (
  <Card>
    <div style={{ display:"flex", alignItems:"flex-start", gap:16 }}>
      <div style={{ width:52, height:52, borderRadius:14, background:color+"18", display:"flex", alignItems:"center", justifyContent:"center", fontSize:24, flexShrink:0 }}>{icon}</div>
      <div>
        <div style={{ fontSize:13, color:T.muted, marginBottom:4 }}>{label}</div>
        <div style={{ fontSize:24, fontWeight:800, color:T.navy, fontFamily:"Georgia,serif" }}>{value}</div>
        {sub && <div style={{ fontSize:12, color:T.muted, marginTop:2 }}>{sub}</div>}
      </div>
    </div>
  </Card>
);

const Sparkline = ({ data, color = T.violet, h = 40, w = 120 }) => {
  if (!data?.length) return null;
  const mn = Math.min(...data), mx = Math.max(...data), rng = mx - mn || 1;
  const pts = data.map((v, i) => `${(i/(data.length-1))*w},${h - ((v-mn)/rng)*(h-8) - 4}`).join(" ");
  return (
    <svg width={w} height={h} style={{ display:"block" }}>
      <defs>
        <linearGradient id={`sg${color.replace("#","")}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={color} stopOpacity=".6"/>
          <stop offset="100%" stopColor={color}/>
        </linearGradient>
      </defs>
      <polyline fill="none" stroke={`url(#sg${color.replace("#","")})`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={pts}/>
    </svg>
  );
};

const Modal = ({ title, children, onClose, width = 520 }) => (
  <div style={{ position:"fixed", inset:0, background:"rgba(15,10,30,.7)", zIndex:300, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
    <Card style={{ width:"100%", maxWidth:width, maxHeight:"90vh", overflow:"auto", padding:32 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h3 style={{ fontFamily:"Georgia,serif", fontSize:20, color:T.navy }}>{title}</h3>
        <button onClick={onClose} style={{ background:"none", border:"none", fontSize:24, cursor:"pointer", color:T.muted }}>×</button>
      </div>
      {children}
    </Card>
  </div>
);

const TabBar = ({ tabs, active, onChange }) => (
  <div style={{ display:"flex", gap:4, borderBottom:`1px solid ${T.border}`, marginBottom:24 }}>
    {tabs.map(t => (
      <button key={t.id} onClick={() => onChange(t.id)} style={{ padding:"10px 20px", background:"none", border:"none", borderBottom:active===t.id?`2px solid ${T.violet}`:"2px solid transparent", color:active===t.id?T.violet:T.muted, fontWeight:active===t.id?700:500, fontSize:14, cursor:"pointer", fontFamily:"inherit", marginBottom:-1 }}>
        {t.icon} {t.label}
      </button>
    ))}
  </div>
);

// ── Logo component ────────────────────────────────────────────
const Logo = ({ size = "md", dark = false }) => {
  const s = { sm:{ icon:32, font:16, gap:8 }, md:{ icon:42, font:22, gap:10 }, lg:{ icon:56, font:30, gap:14 } }[size];
  return (
    <div style={{ display:"flex", alignItems:"center", gap:s.gap }}>
      <div style={{ width:s.icon, height:s.icon, borderRadius:Math.round(s.icon*.28), background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:s.icon*.45, fontWeight:900, color:"#fff", letterSpacing:-1, boxShadow:`0 4px 16px ${T.violet}50` }}>
        S
      </div>
      <span style={{ fontFamily:"Georgia,serif", fontWeight:700, fontSize:s.font, color:dark?"#fff":T.navy, letterSpacing:-.5 }}>
        Super<span style={{ color:T.violet }}>Med</span>
      </span>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// LOGIN PAGE
// ══════════════════════════════════════════════════════════════
function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ email:"", password:"" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handle = async e => {
    e.preventDefault(); setLoading(true); setError("");
    await delay(600);
    if (form.email && form.password) {
      const role = form.email.includes("doc")?"doctor":form.email.includes("lab")?"lab":form.email.includes("admin")?"admin":"patient";
      const names = { doctor:"Dr. Ananya Sharma", lab:"LabCorp Staff", admin:"Admin User", patient:"Ravi Kumar" };
      onLogin({ token:"mock-jwt", user:{ id:"u1", email:form.email, role, full_name:names[role] } });
    } else { setError("Enter email and password"); setLoading(false); }
  };

  return (
    <div style={{ minHeight:"100vh", background:T.midnight, display:"flex", overflow:"hidden" }}>
      {/* Left hero panel */}
      <div style={{ flex:1, background:`linear-gradient(135deg,${T.darkBg} 0%,#2D1B69 50%,#1A0F3C 100%)`, display:"flex", flexDirection:"column", justifyContent:"center", padding:"60px 80px", position:"relative", overflow:"hidden" }}>
        {/* Decorative circles */}
        <div style={{ position:"absolute", top:-120, right:-120, width:400, height:400, borderRadius:"50%", background:`radial-gradient(circle,${T.violet}25 0%,transparent 70%)`, pointerEvents:"none" }}/>
        <div style={{ position:"absolute", bottom:-80, left:-80, width:300, height:300, borderRadius:"50%", background:`radial-gradient(circle,${T.gold}15 0%,transparent 70%)`, pointerEvents:"none" }}/>
        {/* Grid lines */}
        <div style={{ position:"absolute", inset:0, backgroundImage:`linear-gradient(rgba(124,58,237,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(124,58,237,.06) 1px,transparent 1px)`, backgroundSize:"50px 50px", pointerEvents:"none" }}/>

        <div style={{ position:"relative" }}>
          <Logo size="lg" dark />
          <div style={{ marginTop:48 }}>
            <div style={{ display:"inline-flex", alignItems:"center", gap:8, background:"rgba(124,58,237,.2)", border:"1px solid rgba(124,58,237,.4)", borderRadius:100, padding:"6px 16px", marginBottom:24 }}>
              <span style={{ width:7, height:7, background:T.gold, borderRadius:"50%", display:"inline-block" }}/>
              <span style={{ fontSize:13, color:T.gold, fontWeight:600 }}>India's AI-Powered Health OS</span>
            </div>
            <h1 style={{ fontFamily:"Georgia,serif", fontSize:48, fontWeight:800, color:"#fff", lineHeight:1.15, marginBottom:20 }}>
              Healthcare<br/>
              <span style={{ background:`linear-gradient(90deg,${T.violet},${T.gold})`, WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>reimagined</span><br/>
              with AI.
            </h1>
            <p style={{ fontSize:17, color:"rgba(255,255,255,.55)", lineHeight:1.75, maxWidth:420, marginBottom:48 }}>
              Doctors, patients, labs, and insurers — all connected in one intelligent platform. Powered by Claude AI.
            </p>
          </div>
          {/* Stats */}
          <div style={{ display:"flex", gap:40 }}>
            {[["50K+","Doctors"],["5M+","Records"],["ABDM","Compliant"]].map(([v,l]) => (
              <div key={l}>
                <div style={{ fontFamily:"Georgia,serif", fontSize:28, fontWeight:800, color:T.gold }}>{v}</div>
                <div style={{ fontSize:13, color:"rgba(255,255,255,.45)", marginTop:2 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right login form */}
      <div style={{ width:480, background:T.white, display:"flex", flexDirection:"column", justifyContent:"center", padding:"60px 56px" }}>
        <div style={{ marginBottom:40 }}>
          <h2 style={{ fontFamily:"Georgia,serif", fontSize:28, color:T.navy, marginBottom:8 }}>Welcome back</h2>
          <p style={{ fontSize:14, color:T.muted }}>Sign in to your SuperMed account</p>
        </div>

        {error && (
          <div style={{ background:"#FEE2E2", color:"#991B1B", padding:"12px 16px", borderRadius:10, marginBottom:20, fontSize:14 }}>{error}</div>
        )}

        <form onSubmit={handle}>
          <Input label="Email address" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email:e.target.value }))} placeholder="you@example.com" required />
          <Input label="Password" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password:e.target.value }))} placeholder="••••••••" required />
          <Btn style={{ width:"100%", padding:14, fontSize:15, marginBottom:16 }} size="lg" disabled={loading}>
            {loading ? "Signing in…" : "Sign In →"}
          </Btn>
        </form>

        <div style={{ position:"relative", textAlign:"center", margin:"8px 0 20px" }}>
          <div style={{ height:1, background:T.border }}/>
          <span style={{ position:"absolute", top:-10, left:"50%", transform:"translateX(-50%)", background:T.white, padding:"0 12px", fontSize:12, color:T.muted }}>Quick demo</span>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {[{r:"patient",icon:"👤",e:"patient@demo.com"},{r:"doctor",icon:"👨‍⚕️",e:"doctor@demo.com"},{r:"lab",icon:"🧪",e:"lab@demo.com"},{r:"admin",icon:"⚙️",e:"admin@demo.com"}].map(({ r, icon, e }) => (
            <button key={r} onClick={() => setForm({ email:e, password:"demo123" })} style={{ padding:"10px", border:`1px solid ${T.border}`, borderRadius:10, fontSize:13, fontWeight:600, color:T.slate, background:"#FDFCFF", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
              {icon} <span style={{ textTransform:"capitalize" }}>{r}</span>
            </button>
          ))}
        </div>

        <p style={{ fontSize:12, color:T.muted, textAlign:"center", marginTop:32 }}>
          © 2026 SuperMed Technologies Pvt. Ltd.
        </p>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PATIENT DASHBOARD
// ══════════════════════════════════════════════════════════════
function PatientDashboard({ user, setPage }) {
  const vitals = MOCK.vitalsHistory;
  const latest = vitals[0];
  const upcoming = MOCK.appointments.filter(a => a.status !== "completed");

  return (
    <div>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:26, color:T.navy, marginBottom:4 }}>
          Good morning, {user.full_name.split(" ")[0]} 👋
        </h1>
        <p style={{ color:T.muted, fontSize:15 }}>Thursday, April 2, 2026 · Chennai</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:24 }}>
        <StatCard icon="❤️" label="Heart Rate"     value={`${latest.heart_rate} bpm`}                               sub="Normal range"     color={T.error}   />
        <StatCard icon="🩸" label="Blood Pressure" value={`${latest.systolic_bp}/${latest.diastolic_bp}`}            sub="mmHg · Elevated"  color={T.violet}  />
        <StatCard icon="🩺" label="Blood Glucose"  value={`${latest.blood_glucose} mg/dL`}                           sub="Fasting · Normal" color={T.gold}    />
        <StatCard icon="💧" label="SpO2"           value={`${latest.spo2}%`}                                         sub="Excellent"        color={T.success} />
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:20, marginBottom:20 }}>
        <Card>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:20 }}>Vitals Trends — 14 days</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
            {[
              { label:"Heart Rate",    key:"heart_rate",    unit:"bpm",   color:T.error   },
              { label:"Systolic BP",   key:"systolic_bp",   unit:"mmHg",  color:T.violet  },
              { label:"Blood Glucose", key:"blood_glucose", unit:"mg/dL", color:T.gold    },
              { label:"SpO2",          key:"spo2",          unit:"%",     color:T.success },
            ].map(m => {
              const data = vitals.slice(0,14).reverse().map(v => v[m.key]);
              return (
                <div key={m.key}>
                  <div style={{ fontSize:12, fontWeight:600, color:T.muted, marginBottom:4 }}>{m.label}</div>
                  <div style={{ fontSize:20, fontWeight:800, color:m.color }}>{data[data.length-1]} <span style={{ fontSize:12, fontWeight:400, color:T.muted }}>{m.unit}</span></div>
                  <Sparkline data={data} color={m.color} w={150} h={38} />
                </div>
              );
            })}
          </div>
        </Card>

        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <Card style={{ flex:1 }}>
            <div style={{ fontWeight:700, fontSize:14, color:T.navy, marginBottom:14 }}>📅 Upcoming</div>
            {upcoming.slice(0,2).map(a => (
              <div key={a.id} style={{ marginBottom:14, paddingBottom:14, borderBottom:`1px solid ${T.border}` }}>
                <div style={{ fontWeight:600, fontSize:13, color:T.navy }}>{a.doctor_name}</div>
                <div style={{ fontSize:12, color:T.muted }}>{new Date(a.scheduled_at).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</div>
                <div style={{ marginTop:6 }}><Badge status={a.status} /></div>
              </div>
            ))}
            <Btn size="sm" style={{ width:"100%" }} onClick={() => setPage("appointments")}>View All</Btn>
          </Card>
          <Card style={{ flex:1 }}>
            <div style={{ fontWeight:700, fontSize:14, color:T.navy, marginBottom:12 }}>💊 Active Meds</div>
            {MOCK.prescriptions[0]?.meds.slice(0,3).map((m,i) => (
              <div key={i} style={{ display:"flex", gap:10, marginBottom:10, fontSize:13 }}>
                <div style={{ width:32, height:32, borderRadius:10, background:T.violetLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>💊</div>
                <div>
                  <div style={{ fontWeight:600, color:T.navy }}>{m.drug}</div>
                  <div style={{ color:T.muted, fontSize:12 }}>{m.dose} · {m.freq}</div>
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {/* AI Health Score banner */}
      <div style={{ borderRadius:16, background:`linear-gradient(135deg,${T.darkBg},#2D1B69)`, padding:28, display:"flex", alignItems:"center", gap:40, flexWrap:"wrap", position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", right:-40, top:-40, width:200, height:200, borderRadius:"50%", background:`radial-gradient(circle,${T.gold}15,transparent 70%)` }}/>
        <div>
          <div style={{ fontSize:13, color:"rgba(255,255,255,.5)", marginBottom:4 }}>🤖 AI Health Score</div>
          <div style={{ fontFamily:"Georgia,serif", fontSize:48, fontWeight:800, color:T.gold, lineHeight:1 }}>74 <span style={{ fontSize:18, color:"rgba(255,255,255,.3)" }}>/ 100</span></div>
        </div>
        <div style={{ flex:1, color:"rgba(255,255,255,.65)", fontSize:14, lineHeight:1.65 }}>
          Vitals are mostly within normal range. Blood pressure slightly elevated — continue Amlodipine. Next follow-up: Apr 20.
        </div>
        <Btn variant="gold" onClick={() => setPage("ai")}>Full AI Report →</Btn>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// DOCTOR DASHBOARD
// ══════════════════════════════════════════════════════════════
function DoctorDashboard({ user }) {
  const todayApts = MOCK.appointments.filter(a => a.scheduled_at.startsWith("2026-04-02") && a.status !== "completed");
  const [rxModal, setRxModal] = useState(false);
  const [activeApt, setActiveApt] = useState(null);
  const [rx, setRx] = useState({ diagnosis:"", meds:[{ drug:"", dose:"", freq:"", days:"" }], notes:"", follow_up:"" });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSug, setAiSug] = useState(null);

  const getAI = async () => {
    if (!rx.diagnosis) return;
    setAiLoading(true);
    try {
      const p = MOCK.patients.find(pt => pt.id === activeApt?.patient_id) || MOCK.patients[0];
      const raw = await callClaude(
        `Clinical decision support AI. Return ONLY valid JSON, no extra text:
{"medications":[{"drug":"string","dose":"string","freq":"string","days":30,"notes":"string"}],"icd10":["code - description"],"investigations":["string"],"advice":"string"}`,
        [{ role:"user", content:`Diagnosis: ${rx.diagnosis}. Patient: ${p.age}yo ${p.gender}, allergies: ${p.allergies.join(",")||"none"}, chronic: ${p.chronic.join(",")||"none"}.` }], 600
      );
      try { setAiSug(JSON.parse(raw.replace(/```json|```/g,"").trim())); }
      catch { setAiSug({ raw }); }
    } catch(e) { setAiSug({ error:e.message }); }
    finally { setAiLoading(false); }
  };

  return (
    <div>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:26, color:T.navy, marginBottom:4 }}>Doctor Dashboard</h1>
        <p style={{ color:T.muted }}>{user.full_name} · Cardiology · Apollo Hospitals</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:24 }}>
        <StatCard icon="👥" label="Today's Queue"         value={todayApts.length}                                          color={T.violet}  />
        <StatCard icon="✅" label="Completed Today"       value={MOCK.appointments.filter(a=>a.status==="completed").length} color={T.success} />
        <StatCard icon="🧪" label="Pending Lab Orders"    value={MOCK.labOrders.filter(l=>l.status!=="completed").length}   color={T.gold}    />
        <StatCard icon="💊" label="Prescriptions (Month)" value={MOCK.prescriptions.length}                                  color={T.error}   />
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        <Card>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>📋 Today's Queue</div>
          {todayApts.map((a, i) => (
            <div key={a.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 0", borderBottom:`1px solid ${T.border}` }}>
              <div style={{ width:36, height:36, borderRadius:"50%", background:`hsl(${260+i*30},60%,88%)`, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:13, color:T.navy, flexShrink:0 }}>#{a.token}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:14, color:T.navy }}>{a.patient_name}</div>
                <div style={{ fontSize:12, color:T.muted }}>{a.chief_complaint} · {a.type}</div>
              </div>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <Badge status={a.status} />
                <Btn size="sm" onClick={() => { setActiveApt(a); setRxModal(true); }}>Rx</Btn>
              </div>
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>👤 Recent Patients</div>
          {MOCK.patients.map(p => (
            <div key={p.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"11px 0", borderBottom:`1px solid ${T.border}` }}>
              <div style={{ width:38, height:38, borderRadius:"50%", background:T.violetLight, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:14, color:T.violet, flexShrink:0 }}>{p.name[0]}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:13, color:T.navy }}>{p.name} <span style={{ fontWeight:400, color:T.muted }}>· {p.age}y · {p.gender}</span></div>
                <div style={{ fontSize:12, color:T.muted }}>{p.chronic.join(", ") || "No chronic conditions"}</div>
              </div>
              <Btn size="sm" variant="ghost">View</Btn>
            </div>
          ))}
        </Card>
      </div>

      {rxModal && (
        <Modal title="Write Prescription" onClose={() => { setRxModal(false); setAiSug(null); }} width={680}>
          <div style={{ padding:"10px 16px", background:T.violetLight, borderRadius:10, marginBottom:16, fontSize:13, color:T.violetDark, fontWeight:600 }}>
            Patient: {activeApt?.patient_name} · {MOCK.patients.find(p=>p.id===activeApt?.patient_id)?.age}y
          </div>
          <Input label="Diagnosis" placeholder="e.g. Hypertension Stage 1" value={rx.diagnosis} onChange={e => setRx(r => ({ ...r, diagnosis:e.target.value }))} />
          <div style={{ display:"flex", gap:10, marginBottom:16 }}>
            <Btn variant="gold" size="sm" onClick={getAI} disabled={aiLoading || !rx.diagnosis}>
              {aiLoading ? "🤖 Analyzing…" : "🤖 AI Suggestions"}
            </Btn>
          </div>
          {aiSug && !aiSug.error && (
            <div style={{ background:"#F0FDF4", border:"1px solid #BBF7D0", borderRadius:12, padding:16, marginBottom:16 }}>
              <div style={{ fontSize:13, fontWeight:700, color:"#166534", marginBottom:10 }}>🤖 AI Clinical Suggestions</div>
              {aiSug.medications?.map((m, i) => (
                <div key={i} style={{ display:"flex", gap:10, alignItems:"center", marginBottom:8 }}>
                  <span style={{ fontSize:12, color:T.body, flex:1 }}>💊 <strong>{m.drug}</strong> {m.dose} · {m.freq} · {m.days}d</span>
                  <Btn size="sm" onClick={() => setRx(r => ({ ...r, meds:[...r.meds, { drug:m.drug, dose:m.dose, freq:m.freq, days:m.days }] }))}>+ Add</Btn>
                </div>
              ))}
              {aiSug.icd10 && <div style={{ fontSize:12, color:T.muted, marginTop:8 }}>ICD-10: {aiSug.icd10.join(" · ")}</div>}
              {aiSug.advice && <div style={{ fontSize:12, color:"#166534", marginTop:8 }}>💡 {aiSug.advice}</div>}
            </div>
          )}
          <div style={{ fontWeight:600, fontSize:13, color:T.navy, marginBottom:10 }}>Medications</div>
          {rx.meds.map((m, i) => (
            <div key={i} style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr 1fr auto", gap:8, marginBottom:8 }}>
              {[["Drug name","drug"],["Dose","dose"],["Frequency","freq"],["Days","days"]].map(([ph, k]) => (
                <input key={k} placeholder={ph} value={m[k]} onChange={e => setRx(r => { const ms=[...r.meds]; ms[i]={...ms[i],[k]:e.target.value}; return {...r,meds:ms}; })} style={{ padding:"8px 12px", border:`1px solid ${T.border}`, borderRadius:8, fontSize:13, fontFamily:"inherit" }} />
              ))}
              <button onClick={() => setRx(r => ({ ...r, meds:r.meds.filter((_,j)=>j!==i) }))} style={{ padding:"8px 12px", border:"none", background:"#FEE2E2", color:"#991B1B", borderRadius:8, cursor:"pointer", fontSize:16 }}>×</button>
            </div>
          ))}
          <Btn size="sm" variant="ghost" onClick={() => setRx(r => ({ ...r, meds:[...r.meds, { drug:"", dose:"", freq:"", days:"" }] }))} style={{ marginBottom:16 }}>+ Add Medication</Btn>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            <Input label="Notes" placeholder="Dietary advice…" value={rx.notes} onChange={e => setRx(r => ({ ...r, notes:e.target.value }))} />
            <Input label="Follow-up Date" type="date" value={rx.follow_up} onChange={e => setRx(r => ({ ...r, follow_up:e.target.value }))} />
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <Btn onClick={() => { alert("✅ Prescription saved & sent to patient!"); setRxModal(false); setAiSug(null); }}>Save & Send</Btn>
            <Btn variant="ghost" onClick={() => { setRxModal(false); setAiSug(null); }}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// LAB PORTAL
// ══════════════════════════════════════════════════════════════
function LabPortal() {
  const [orders, setOrders] = useState(MOCK.labOrders);
  const [uploadModal, setUploadModal] = useState(null);
  const [search, setSearch] = useState("");
  const flow = ["ordered","sample_collected","processing","completed"];

  const advance = id => setOrders(os => os.map(o => {
    if (o.id !== id) return o;
    return { ...o, status: flow[Math.min(flow.indexOf(o.status)+1, flow.length-1)] };
  }));

  const filtered = orders.filter(o =>
    o.patient_name.toLowerCase().includes(search.toLowerCase()) ||
    o.tests.some(t => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:26, color:T.navy, marginBottom:4 }}>Lab Portal</h1>
        <p style={{ color:T.muted }}>Manage test orders, samples, and report uploads</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:24 }}>
        {[{l:"Ordered",s:"ordered",i:"📋",c:T.info},{l:"Collected",s:"sample_collected",i:"🧫",c:T.gold},{l:"Processing",s:"processing",i:"🔬",c:T.violet},{l:"Completed",s:"completed",i:"✅",c:T.success}].map(x => (
          <StatCard key={x.s} icon={x.i} label={x.l} value={orders.filter(o=>o.status===x.s).length} color={x.c} />
        ))}
      </div>
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy }}>All Lab Orders</div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search patient or test…" style={{ padding:"8px 14px", border:`1px solid ${T.border}`, borderRadius:10, fontSize:13, fontFamily:"inherit", width:220 }} />
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {filtered.map(o => (
            <div key={o.id} style={{ border:`1px solid ${T.border}`, borderRadius:12, padding:16, display:"flex", alignItems:"center", gap:16 }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
                  <div style={{ fontWeight:700, fontSize:14, color:T.navy }}>{o.patient_name}</div>
                  <Badge status={o.status} />
                </div>
                <div style={{ fontSize:12, color:T.muted, marginBottom:6 }}>By {o.doctor_name} · {new Date(o.ordered_at).toLocaleDateString("en-IN")}</div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {o.tests.map(t => <span key={t} style={{ background:T.violetLight, color:T.violetDark, fontSize:11, fontWeight:600, padding:"3px 10px", borderRadius:20 }}>{t}</span>)}
                </div>
              </div>
              <div style={{ display:"flex", gap:8, flexDirection:"column", alignItems:"flex-end" }}>
                <div style={{ fontSize:12, color:T.muted }}>📱 {o.patient_phone}</div>
                {o.status !== "completed"
                  ? <Btn size="sm" onClick={() => advance(o.id)}>{o.status==="ordered"?"Mark Collected":o.status==="sample_collected"?"Mark Processing":"Mark Complete"}</Btn>
                  : <Btn size="sm" variant="ghost" onClick={() => setUploadModal(o)}>📤 Upload Report</Btn>
                }
              </div>
            </div>
          ))}
        </div>
      </Card>

      {uploadModal && (
        <Modal title="Upload Lab Report" onClose={() => setUploadModal(null)}>
          <div style={{ padding:"12px 16px", background:T.violetLight, borderRadius:10, marginBottom:16, fontSize:13, color:T.violetDark, fontWeight:600 }}>
            {uploadModal.patient_name} · {uploadModal.tests.join(", ")}
          </div>
          <div style={{ border:`2px dashed ${T.violet}`, borderRadius:12, padding:32, textAlign:"center", marginBottom:16, background:"#FDFCFF", cursor:"pointer" }}>
            <div style={{ fontSize:32, marginBottom:8 }}>📁</div>
            <div style={{ fontWeight:600, color:T.navy, marginBottom:4 }}>Drop PDF here or click to browse</div>
            <div style={{ fontSize:13, color:T.muted }}>PDF, JPG, PNG up to 20MB</div>
          </div>
          <Input label="Report Notes (optional)" placeholder="All values within normal range…" />
          <div style={{ padding:"12px 16px", background:"#EFF6FF", border:"1px solid #BFDBFE", borderRadius:10, marginBottom:16, fontSize:13, color:"#1E40AF" }}>
            🔐 Shared with patient and doctor with full consent tracking.
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <Btn onClick={() => { alert("✅ Report uploaded & shared!"); setUploadModal(null); }}>Upload & Share</Btn>
            <Btn variant="ghost" onClick={() => setUploadModal(null)}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// ADMIN PANEL
// ══════════════════════════════════════════════════════════════
function AdminPanel() {
  const [tab, setTab] = useState("overview");
  const [users, setUsers] = useState(MOCK.users);

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:26, color:T.navy, marginBottom:4 }}>Admin Panel</h1>
        <p style={{ color:T.muted }}>SuperMed platform management</p>
      </div>
      <TabBar tabs={[{id:"overview",icon:"📊",label:"Overview"},{id:"users",icon:"👥",label:"Users"},{id:"activity",icon:"📋",label:"Activity"}]} active={tab} onChange={setTab} />

      {tab === "overview" && (
        <div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginBottom:24 }}>
            <StatCard icon="👥" label="Total Users"        value={users.length}                    color={T.violet}  />
            <StatCard icon="📅" label="Total Appointments" value={MOCK.appointments.length}         color={T.gold}    />
            <StatCard icon="🧪" label="Lab Orders"         value={MOCK.labOrders.length}            color={T.success} />
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
            <Card>
              <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>Recent Appointments</div>
              {MOCK.appointments.slice(0,4).map(a => (
                <div key={a.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0", borderBottom:`1px solid ${T.border}` }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:600, color:T.navy }}>{a.patient_name}</div>
                    <div style={{ fontSize:12, color:T.muted }}>{a.doctor_name}</div>
                  </div>
                  <Badge status={a.status} />
                </div>
              ))}
            </Card>
            <Card>
              <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>Lab Order Pipeline</div>
              {["ordered","sample_collected","processing","completed"].map(s => {
                const cnt = MOCK.labOrders.filter(l=>l.status===s).length;
                const pct = (cnt / MOCK.labOrders.length) * 100;
                return (
                  <div key={s} style={{ marginBottom:14 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                      <span style={{ fontSize:13, color:T.body, textTransform:"capitalize" }}>{s.replace("_"," ")}</span>
                      <span style={{ fontSize:13, fontWeight:700, color:T.navy }}>{cnt}</span>
                    </div>
                    <div style={{ height:8, background:T.border, borderRadius:4, overflow:"hidden" }}>
                      <div style={{ height:"100%", width:`${pct}%`, background:`linear-gradient(90deg,${T.violet},${T.violetMid})`, borderRadius:4 }}/>
                    </div>
                  </div>
                );
              })}
            </Card>
          </div>
        </div>
      )}

      {tab === "users" && (
        <Card>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>All Users</div>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead><tr style={{ borderBottom:`2px solid ${T.border}` }}>
              {["Name","Role","Status","Joined","Actions"].map(h => (
                <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontSize:11, fontWeight:700, color:T.muted, textTransform:"uppercase" }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>{users.map(u => (
              <tr key={u.id} style={{ borderBottom:`1px solid ${T.border}`, opacity:u.active?1:.6 }}>
                <td style={{ padding:"12px", fontWeight:600, color:T.navy }}>{u.name}<div style={{ fontSize:11, color:T.muted }}>{u.email}</div></td>
                <td style={{ padding:"12px" }}><span style={{ background:T.violetLight, color:T.violet, fontSize:11, fontWeight:700, padding:"3px 10px", borderRadius:20, textTransform:"capitalize" }}>{u.role}</span></td>
                <td style={{ padding:"12px" }}><Badge status={u.active?"active":"inactive"} /></td>
                <td style={{ padding:"12px", color:T.muted }}>{u.joined}</td>
                <td style={{ padding:"12px" }}>
                  <Btn size="sm" variant={u.active?"danger":"ghost"} onClick={() => setUsers(us => us.map(x => x.id===u.id?{...x,active:!x.active}:x))}>
                    {u.active?"Deactivate":"Activate"}
                  </Btn>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}

      {tab === "activity" && (
        <Card>
          <div style={{ fontWeight:700, fontSize:15, color:T.navy, marginBottom:16 }}>Platform Activity Log</div>
          {[
            { time:"2 min ago",   user:"Ravi Kumar",         action:"Uploaded CBC Report",                          icon:"📁", color:T.violet  },
            { time:"5 min ago",   user:"Dr. Ananya Sharma",  action:"Created prescription for Suresh Babu",         icon:"💊", color:T.gold    },
            { time:"12 min ago",  user:"LabCorp Staff",      action:"Marked sample collected for Ravi Kumar",       icon:"🧫", color:T.warning },
            { time:"28 min ago",  user:"Priya Nair",         action:"Booked appointment with Dr. Meera Patel",      icon:"📅", color:T.success },
            { time:"1 hour ago",  user:"Ravi Kumar",         action:"Shared CBC Report with Dr. Ananya Sharma",     icon:"🔗", color:T.info    },
            { time:"2 hours ago", user:"Suresh Babu",        action:"Filed insurance claim SPM-1712345678",         icon:"🛡️", color:T.error   },
          ].map((e, i) => (
            <div key={i} style={{ display:"flex", gap:14, padding:"12px 0", borderBottom:`1px solid ${T.border}` }}>
              <div style={{ width:36, height:36, borderRadius:10, background:e.color+"15", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>{e.icon}</div>
              <div>
                <div style={{ fontSize:13, fontWeight:600, color:T.navy }}>{e.user} <span style={{ fontWeight:400, color:T.muted }}>— {e.action}</span></div>
                <div style={{ fontSize:12, color:T.muted }}>{e.time}</div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// APPOINTMENTS PAGE
// ══════════════════════════════════════════════════════════════
function AppointmentsPage() {
  const [apts, setApts] = useState(MOCK.appointments);
  const [showBook, setShowBook] = useState(false);
  const [form, setForm] = useState({ doctor_id:"", scheduled_at:"", type:"in-person", chief_complaint:"" });
  const doctors = [
    { id:"d1", full_name:"Dr. Ananya Sharma", spec:"Cardiologist",     fee:800,  hospital:"Apollo Hospitals"   },
    { id:"d2", full_name:"Dr. Meera Patel",   spec:"Dermatologist",    fee:600,  hospital:"Fortis Malar"       },
    { id:"d3", full_name:"Dr. Suresh Rao",    spec:"General Physician",fee:400,  hospital:"Dr. Rao's Clinic"   },
    { id:"d4", full_name:"Dr. Priya Iyer",    spec:"Neurologist",      fee:1200, hospital:"MIOT International" },
    { id:"d5", full_name:"Dr. Kiran Reddy",   spec:"Endocrinologist",  fee:900,  hospital:"Narayana Health"    },
  ];

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy }}>Appointments</h1>
        <Btn onClick={() => setShowBook(!showBook)}>+ Book Appointment</Btn>
      </div>

      {showBook && (
        <Card style={{ marginBottom:24, border:`1px solid ${T.violet}` }}>
          <h3 style={{ fontFamily:"Georgia,serif", fontSize:18, color:T.navy, marginBottom:16 }}>Book New Appointment</h3>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:12, marginBottom:16 }}>
            {doctors.map(d => (
              <div key={d.id} onClick={() => setForm(f => ({ ...f, doctor_id:d.id }))} style={{ border:`2px solid ${form.doctor_id===d.id?T.violet:T.border}`, borderRadius:12, padding:16, cursor:"pointer", background:form.doctor_id===d.id?T.violetLight:"#fff", transition:"all .2s" }}>
                <div style={{ fontWeight:700, fontSize:14, color:T.navy }}>{d.full_name}</div>
                <div style={{ fontSize:12, color:T.muted }}>{d.spec} · {d.hospital}</div>
                <div style={{ fontSize:13, color:T.violet, fontWeight:700, marginTop:6 }}>₹{d.fee}</div>
              </div>
            ))}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Input label="Date & Time" type="datetime-local" value={form.scheduled_at} onChange={e => setForm(f => ({ ...f, scheduled_at:e.target.value }))} />
            <Select label="Visit Type" value={form.type} onChange={e => setForm(f => ({ ...f, type:e.target.value }))}>
              <option value="in-person">🏥 In-Person</option>
              <option value="video">📹 Video Call</option>
              <option value="phone">📞 Phone</option>
            </Select>
          </div>
          <Input label="Chief Complaint" placeholder="Describe your main concern…" value={form.chief_complaint} onChange={e => setForm(f => ({ ...f, chief_complaint:e.target.value }))} />
          <div style={{ display:"flex", gap:10 }}>
            <Btn disabled={!form.doctor_id || !form.scheduled_at} onClick={() => { setApts(a => [{ id:`a${Date.now()}`, patient_id:"p1", patient_name:"Ravi Kumar", ...form, doctor_name:doctors.find(d=>d.id===form.doctor_id)?.full_name||"TBA", status:"pending", token:apts.length+1 }, ...a]); setShowBook(false); }}>Confirm Booking</Btn>
            <Btn variant="ghost" onClick={() => setShowBook(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      <Card>
        <div style={{ fontSize:15, fontWeight:700, color:T.navy, marginBottom:16 }}>All Appointments</div>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
          <thead><tr style={{ borderBottom:`2px solid ${T.border}` }}>
            {["Doctor","Date & Time","Type","Complaint","Status"].map(h => (
              <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontSize:11, fontWeight:700, color:T.muted, textTransform:"uppercase" }}>{h}</th>
            ))}
          </tr></thead>
          <tbody>{apts.map(a => (
            <tr key={a.id} style={{ borderBottom:`1px solid ${T.border}` }}>
              <td style={{ padding:"12px", fontWeight:600, color:T.navy }}>{a.doctor_name}</td>
              <td style={{ padding:"12px", color:T.body }}>{new Date(a.scheduled_at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</td>
              <td style={{ padding:"12px", color:T.body, textTransform:"capitalize" }}>{a.type}</td>
              <td style={{ padding:"12px", color:T.muted, fontSize:12 }}>{a.chief_complaint}</td>
              <td style={{ padding:"12px" }}><Badge status={a.status} /></td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PRESCRIPTIONS PAGE
// ══════════════════════════════════════════════════════════════
function PrescriptionsPage() {
  const [expanded, setExpanded] = useState(null);
  return (
    <div>
      <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy, marginBottom:24 }}>Prescriptions & EMR</h1>
      {MOCK.prescriptions.map(p => (
        <Card key={p.id} style={{ marginBottom:16 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", cursor:"pointer" }} onClick={() => setExpanded(expanded===p.id?null:p.id)}>
            <div style={{ display:"flex", gap:14 }}>
              <div style={{ width:46, height:46, borderRadius:12, background:T.violetLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>💊</div>
              <div>
                <div style={{ fontWeight:700, fontSize:15, color:T.navy }}>{p.diagnosis}</div>
                <div style={{ fontSize:13, color:T.muted }}>Prescribed: {p.created_at} · {p.meds.length} medications</div>
                <div style={{ fontSize:12, color:T.violet, marginTop:2 }}>ICD-10: {p.icd10.join(", ")}</div>
              </div>
            </div>
            <div style={{ textAlign:"right" }}>
              {p.follow_up && <div style={{ fontSize:12, color:T.gold, fontWeight:600 }}>Follow-up: {p.follow_up}</div>}
              <div style={{ marginTop:6, fontSize:18, color:T.muted }}>{expanded===p.id?"▲":"▼"}</div>
            </div>
          </div>
          {expanded === p.id && (
            <div style={{ marginTop:20, borderTop:`1px solid ${T.border}`, paddingTop:20 }}>
              <div style={{ fontSize:13, fontWeight:700, color:T.navy, marginBottom:12 }}>Medications</div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:12, marginBottom:16 }}>
                {p.meds.map((m, i) => (
                  <div key={i} style={{ background:T.violetLight, borderRadius:10, padding:14, border:`1px solid ${T.violet}20` }}>
                    <div style={{ fontWeight:700, fontSize:14, color:T.navy }}>{m.drug}</div>
                    <div style={{ fontSize:13, color:T.slate, marginTop:4 }}>💊 {m.dose} · {m.freq}</div>
                    <div style={{ fontSize:12, color:T.muted, marginTop:2 }}>⏱ {m.days} days</div>
                  </div>
                ))}
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <Btn variant="ghost" size="sm">📄 Download PDF</Btn>
                <Btn variant="ghost" size="sm">📲 WhatsApp</Btn>
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// VITALS PAGE
// ══════════════════════════════════════════════════════════════
function VitalsPage() {
  const [vitals, setVitals] = useState(MOCK.vitalsHistory);
  const [form, setForm] = useState({ heart_rate:"", systolic_bp:"", diastolic_bp:"", blood_glucose:"", spo2:"", weight_kg:"" });
  const [saved, setSaved] = useState(false);

  const save = () => {
    setVitals(v => [{ ...Object.fromEntries(Object.entries(form).map(([k,v])=>[k,parseFloat(v)||null])), recorded_at:new Date().toISOString() }, ...v]);
    setSaved(true); setTimeout(() => setSaved(false), 2000);
    setForm({ heart_rate:"", systolic_bp:"", diastolic_bp:"", blood_glucose:"", spo2:"", weight_kg:"" });
  };

  const metrics = [
    { key:"heart_rate",    label:"Heart Rate",    unit:"bpm",   color:T.error,   icon:"❤️", normal:"60-100" },
    { key:"systolic_bp",   label:"Systolic BP",   unit:"mmHg",  color:T.violet,  icon:"🩸", normal:"<120"   },
    { key:"blood_glucose", label:"Blood Glucose", unit:"mg/dL", color:T.gold,    icon:"🩺", normal:"70-99"  },
    { key:"spo2",          label:"SpO2",          unit:"%",     color:T.success, icon:"💧", normal:">95"    },
  ];

  return (
    <div>
      <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy, marginBottom:24 }}>Health Records & Vitals</h1>
      <Card style={{ marginBottom:24 }}>
        <div style={{ fontSize:15, fontWeight:700, color:T.navy, marginBottom:16 }}>📊 Log Today's Readings</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
          {[{k:"heart_rate",l:"Heart Rate (bpm)",p:"72"},{k:"systolic_bp",l:"Systolic BP",p:"120"},{k:"diastolic_bp",l:"Diastolic BP",p:"80"},{k:"blood_glucose",l:"Glucose (mg/dL)",p:"95"},{k:"spo2",l:"SpO2 (%)",p:"98"},{k:"weight_kg",l:"Weight (kg)",p:"72"}].map(f => (
            <div key={f.k}>
              <label style={{ fontSize:12, fontWeight:600, color:T.slate, display:"block", marginBottom:5 }}>{f.l}</label>
              <input type="number" placeholder={f.p} value={form[f.k]} onChange={e => setForm(x => ({ ...x, [f.k]:e.target.value }))} style={{ width:"100%", padding:"9px 12px", border:`1px solid ${T.border}`, borderRadius:10, fontSize:14, fontFamily:"inherit", boxSizing:"border-box" }} />
            </div>
          ))}
        </div>
        <div style={{ marginTop:16, display:"flex", alignItems:"center", gap:14 }}>
          <Btn onClick={save}>Save Vitals</Btn>
          {saved && <span style={{ color:T.success, fontSize:14, fontWeight:600 }}>✅ Saved!</span>}
        </div>
      </Card>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:16, marginBottom:24 }}>
        {metrics.map(m => {
          const data = vitals.slice(0,14).reverse().map(v => v[m.key]).filter(Boolean);
          return (
            <Card key={m.key}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:700, color:T.navy }}>{m.icon} {m.label}</div>
                  <div style={{ fontSize:12, color:T.muted }}>Normal: {m.normal} {m.unit}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:24, fontWeight:800, color:m.color }}>{data[data.length-1]}</div>
                  <div style={{ fontSize:11, color:T.muted }}>{m.unit}</div>
                </div>
              </div>
              <Sparkline data={data} color={m.color} w={280} h={50} />
            </Card>
          );
        })}
      </div>

      <Card>
        <div style={{ fontSize:15, fontWeight:700, color:T.navy, marginBottom:16 }}>Vitals History</div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead><tr style={{ borderBottom:`2px solid ${T.border}` }}>
              {["Date","HR","BP","Glucose","SpO2","Weight"].map(h => (
                <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontSize:11, fontWeight:700, color:T.muted, textTransform:"uppercase" }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>{vitals.slice(0,10).map((v,i) => (
              <tr key={i} style={{ borderBottom:`1px solid ${T.border}` }}>
                <td style={{ padding:"10px 12px", color:T.body }}>{new Date(v.recorded_at).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</td>
                <td style={{ padding:"10px 12px", color:T.body }}>{v.heart_rate||"—"}</td>
                <td style={{ padding:"10px 12px", color:T.body }}>{v.systolic_bp&&v.diastolic_bp?`${v.systolic_bp}/${v.diastolic_bp}`:"—"}</td>
                <td style={{ padding:"10px 12px", color:T.body }}>{v.blood_glucose||"—"}</td>
                <td style={{ padding:"10px 12px", color:v.spo2&&v.spo2<95?T.error:T.body }}>{v.spo2||"—"}</td>
                <td style={{ padding:"10px 12px", color:T.body }}>{v.weight_kg?v.weight_kg.toFixed(1):"—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// DOCUMENTS PAGE
// ══════════════════════════════════════════════════════════════
function DocumentsPage() {
  const [docs, setDocs] = useState(MOCK.documents);
  const [shareModal, setShareModal] = useState(null);
  const [shareEmail, setShareEmail] = useState("");
  const [filter, setFilter] = useState("all");

  const typeIcons  = { lab_report:"🧪", insurance_policy:"🛡️", imaging:"🩻", discharge_summary:"📋", prescription:"💊", insurance_claim:"📑", other:"📄" };
  const typeLabels = { lab_report:"Lab Report", insurance_policy:"Insurance Policy", imaging:"Imaging", discharge_summary:"Discharge Summary", prescription:"Prescription", insurance_claim:"Insurance Claim", other:"Document" };
  const filtered   = filter === "all" ? docs : docs.filter(d => d.type === filter);

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy }}>Documents & Reports</h1>
        <Btn>+ Upload</Btn>
      </div>

      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:20 }}>
        {["all", ...Object.keys(typeLabels)].map(t => (
          <button key={t} onClick={() => setFilter(t)} style={{ padding:"7px 16px", borderRadius:100, border:`1px solid ${filter===t?T.violet:T.border}`, background:filter===t?T.violet:"transparent", color:filter===t?"#fff":T.slate, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
            {t === "all" ? "All" : `${typeIcons[t]} ${typeLabels[t]}`}
          </button>
        ))}
      </div>

      <div style={{ border:`2px dashed ${T.violet}`, borderRadius:16, padding:"28px 24px", textAlign:"center", marginBottom:24, background:T.violetLight, cursor:"pointer" }}>
        <div style={{ fontSize:32, marginBottom:8 }}>☁️</div>
        <div style={{ fontSize:14, fontWeight:600, color:T.navy, marginBottom:4 }}>Upload medical records, reports, or insurance documents</div>
        <div style={{ fontSize:12, color:T.muted }}>PDF, JPG, PNG — up to 20MB</div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))", gap:16 }}>
        {filtered.map(d => (
          <Card key={d.id}>
            <div style={{ display:"flex", gap:12, marginBottom:14 }}>
              <div style={{ width:46, height:46, borderRadius:12, background:T.violetLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, flexShrink:0 }}>{typeIcons[d.type]||"📄"}</div>
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:T.navy }}>{d.title}</div>
                <div style={{ fontSize:12, color:T.muted }}>{typeLabels[d.type]}</div>
                <div style={{ fontSize:12, color:T.muted }}>{new Date(d.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</div>
              </div>
            </div>
            {d.tags?.length > 0 && (
              <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:12 }}>
                {d.tags.map(t => <span key={t} style={{ background:"#F3F4F6", color:T.slate, fontSize:11, padding:"2px 8px", borderRadius:20, fontWeight:600 }}>{t}</span>)}
              </div>
            )}
            {d.shared_with?.length > 0 && (
              <div style={{ fontSize:12, color:T.violet, marginBottom:12, fontWeight:600 }}>🔗 Shared: {d.shared_with.join(", ")}</div>
            )}
            <div style={{ display:"flex", gap:8 }}>
              <Btn variant="ghost" style={{ flex:1, fontSize:12, padding:"7px" }} size="sm">👁️ View</Btn>
              <Btn variant="ghost" style={{ flex:1, fontSize:12, padding:"7px" }} size="sm" onClick={() => setShareModal(d)}>🔗 Share</Btn>
              <Btn variant="ghost" style={{ flex:1, fontSize:12, padding:"7px" }} size="sm">⬇️ Save</Btn>
            </div>
          </Card>
        ))}
      </div>

      {shareModal && (
        <Modal title="Share Document" onClose={() => { setShareModal(null); setShareEmail(""); }}>
          <div style={{ padding:"10px 14px", background:T.violetLight, borderRadius:10, marginBottom:16, fontSize:13, color:T.violetDark, fontWeight:600 }}>
            📄 {shareModal.title}
          </div>
          <Input label="Share with (email or org)" placeholder="doctor@hospital.com" value={shareEmail} onChange={e => setShareEmail(e.target.value)} />
          <Select label="Permission"><option>View only</option><option>View & Download</option></Select>
          <Input label="Expiry (optional)" type="date" />
          <div style={{ background:"#FFF7ED", border:"1px solid #FED7AA", borderRadius:10, padding:14, marginBottom:20 }}>
            <div style={{ fontSize:13, color:"#9A3412", fontWeight:600, marginBottom:4 }}>⚠️ Consent Notice</div>
            <div style={{ fontSize:13, color:"#C2410C" }}>You're granting explicit consent for the recipient to access this document. You can revoke anytime.</div>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <Btn onClick={() => { setDocs(ds => ds.map(d => d.id===shareModal.id?{...d,shared_with:[...(d.shared_with||[]),shareEmail]}:d)); alert(`✅ Shared with ${shareEmail}!`); setShareModal(null); setShareEmail(""); }}>Share with Consent</Btn>
            <Btn variant="ghost" onClick={() => { setShareModal(null); setShareEmail(""); }}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// INSURANCE CLAIMS PAGE
// ══════════════════════════════════════════════════════════════
function ClaimsPage() {
  const [claims, setClaims] = useState(MOCK.claims);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ insurer:"", hospital:"", admitted:"", discharged:"", amount:"" });
  const steps = ["draft","submitted","under_review","approved","settled"];

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
        <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy }}>Insurance Claims</h1>
        <Btn onClick={() => setShowNew(true)}>+ File Claim</Btn>
      </div>

      {showNew && (
        <Card style={{ marginBottom:24, border:`1px solid ${T.violet}` }}>
          <h3 style={{ fontFamily:"Georgia,serif", fontSize:18, color:T.navy, marginBottom:16 }}>New Insurance Claim</h3>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Input label="Insurance Provider" placeholder="Star Health…" value={form.insurer} onChange={e => setForm(f => ({ ...f, insurer:e.target.value }))} />
            <Input label="Hospital" placeholder="Apollo Hospitals…" value={form.hospital} onChange={e => setForm(f => ({ ...f, hospital:e.target.value }))} />
            <Input label="Admission Date" type="date" value={form.admitted} onChange={e => setForm(f => ({ ...f, admitted:e.target.value }))} />
            <Input label="Discharge Date" type="date" value={form.discharged} onChange={e => setForm(f => ({ ...f, discharged:e.target.value }))} />
            <Input label="Claimed Amount (₹)" type="number" placeholder="85000" value={form.amount} onChange={e => setForm(f => ({ ...f, amount:e.target.value }))} />
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <Btn disabled={!form.insurer||!form.hospital} onClick={() => { setClaims(c => [{ id:`c${Date.now()}`, number:`SPM-${Date.now()}`, insurer:form.insurer, hospital:form.hospital, admitted:form.admitted, discharged:form.discharged, claimed:parseFloat(form.amount)||0, approved:null, status:"submitted" }, ...c]); setShowNew(false); }}>Submit Claim</Btn>
            <Btn variant="ghost" onClick={() => setShowNew(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
        {claims.map(c => (
          <Card key={c.id}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:20 }}>
              <div>
                <div style={{ fontWeight:700, fontSize:16, color:T.navy }}>{c.insurer}</div>
                <div style={{ fontSize:13, color:T.muted }}>{c.number} · {c.hospital}</div>
              </div>
              <Badge status={c.status} />
            </div>
            {/* Progress */}
            <div style={{ display:"flex", alignItems:"center", marginBottom:20 }}>
              {steps.map((s, i) => {
                const done = i <= steps.indexOf(c.status), curr = i === steps.indexOf(c.status);
                return (
                  <div key={s} style={{ display:"flex", alignItems:"center", flex:1, minWidth:60 }}>
                    <div style={{ textAlign:"center", flex:1 }}>
                      <div style={{ width:28, height:28, borderRadius:"50%", background:done?`linear-gradient(135deg,${T.violet},${T.violetMid})`:T.border, color:done?"#fff":T.muted, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:700, margin:"0 auto 4px", border:curr?`2px solid ${T.gold}`:"none", boxSizing:"border-box" }}>{done&&!curr?"✓":i+1}</div>
                      <div style={{ fontSize:9, color:done?T.violet:T.muted, fontWeight:done?700:400, textTransform:"capitalize", lineHeight:1.2 }}>{s.replace("_"," ")}</div>
                    </div>
                    {i < steps.length-1 && <div style={{ flex:1, height:2, background:done?T.violet:T.border, minWidth:12 }}/>}
                  </div>
                );
              })}
            </div>
            <div style={{ display:"flex", gap:40, flexWrap:"wrap" }}>
              <div><div style={{ fontSize:12, color:T.muted }}>Claimed</div><div style={{ fontSize:20, fontWeight:800, color:T.navy }}>₹{c.claimed.toLocaleString("en-IN")}</div></div>
              {c.approved && <div><div style={{ fontSize:12, color:T.muted }}>Approved</div><div style={{ fontSize:20, fontWeight:800, color:T.success }}>₹{c.approved.toLocaleString("en-IN")}</div></div>}
              {c.status==="settled" && <div><div style={{ fontSize:12, color:T.muted }}>Settled</div><div style={{ fontSize:14, fontWeight:600 }}>{c.settled}</div></div>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// AI ASSISTANT PAGE
// ══════════════════════════════════════════════════════════════
function AIPage({ user }) {
  const [tab, setTab] = useState("chat");
  const [messages, setMessages] = useState([
    { role:"assistant", content:`Hi ${user.full_name.split(" ")[0]}! 👋 I'm SuperBot, your AI health assistant by SuperMed. I can help you understand symptoms, explain medical terms, analyse your vitals, and more.\n\nWhat can I help you with today?` }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [symptoms, setSymptoms] = useState([]);
  const [symInput, setSymInput] = useState("");
  const [symResult, setSymResult] = useState(null);
  const [symLoading, setSymLoading] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const chatRef = useRef(null);

  useEffect(() => { chatRef.current?.scrollTo(0, chatRef.current.scrollHeight); }, [messages]);

  const sendChat = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim(); setInput("");
    setMessages(m => [...m, { role:"user", content:userMsg }]);
    setLoading(true);
    try {
      const v = MOCK.vitalsHistory[0];
      const hist = [...history, { role:"user", content:userMsg }];
      const reply = await callClaude(
        `You are SuperBot, an empathetic AI health assistant for SuperMed — an AI-powered digital health platform.
Patient: 38yo Male, O+ blood group, allergies: Penicillin, chronic: Hypertension. Meds: Amlodipine 5mg + Losartan 50mg.
Latest vitals: BP ${v.systolic_bp}/${v.diastolic_bp} mmHg, HR ${v.heart_rate} bpm, Glucose ${v.blood_glucose} mg/dL, SpO2 ${v.spo2}%.
Rules: Always recommend consulting a licensed doctor for diagnosis/treatment. Be concise, warm, factual.`,
        hist, 600
      );
      setMessages(m => [...m, { role:"assistant", content:reply }]);
      setHistory(h => [...h, { role:"user", content:userMsg }, { role:"assistant", content:reply }]);
    } catch {
      setMessages(m => [...m, { role:"assistant", content:"Sorry, I'm having trouble connecting right now. Please try again in a moment. 🔄" }]);
    } finally { setLoading(false); }
  };

  const checkSymptoms = async () => {
    if (!symptoms.length) return; setSymLoading(true);
    try {
      const raw = await callClaude(
        `Clinical AI triage. Return ONLY valid JSON, no extra text:
{"possible_conditions":[{"name":"string","likelihood":"high|medium|low","description":"string"}],"urgency":"emergency|urgent|routine|self-care","urgency_reason":"string","recommended_specialist":"string","self_care_tips":["string"],"red_flags":["string"],"disclaimer":"string"}`,
        [{ role:"user", content:`Patient: 38yo male, hypertension. Symptoms: ${symptoms.join(", ")}.` }], 800
      );
      try { setSymResult(JSON.parse(raw.replace(/```json|```/g,"").trim())); }
      catch { setSymResult({ possible_conditions:[{name:"Analysis unavailable",likelihood:"low",description:raw.slice(0,200)}], urgency:"routine", urgency_reason:"Please try again", self_care_tips:[], red_flags:[], disclaimer:"" }); }
    } catch(e) { setSymResult({ error:e.message }); }
    finally { setSymLoading(false); }
  };

  const getAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const vd = MOCK.vitalsHistory.slice(0,14);
      const raw = await callClaude(
        `Health analytics AI. Return ONLY valid JSON:
{"overall_health_score":0-100,"trend_summary":"string","insights":[{"metric":"string","status":"normal|warning|critical","message":"string"}],"recommendations":["string"],"alerts":["string"]}`,
        [{ role:"user", content:`Patient: 38yo male, hypertension, on Amlodipine + Losartan. 14-day vitals: ${JSON.stringify(vd.map(v=>({date:v.recorded_at.slice(0,10),hr:v.heart_rate,bp:`${v.systolic_bp}/${v.diastolic_bp}`,glu:v.blood_glucose,spo2:v.spo2})))}` }], 800
      );
      try { setAnalytics(JSON.parse(raw.replace(/```json|```/g,"").trim())); }
      catch { setAnalytics({ overall_health_score:74, trend_summary:raw.slice(0,200), insights:[], recommendations:[], alerts:[] }); }
    } catch(e) { setAnalytics({ error:e.message }); }
    finally { setAnalyticsLoading(false); }
  };

  const urgencyColor = { emergency:T.error, urgent:T.warning, routine:T.violet, "self-care":T.success };

  return (
    <div>
      <h1 style={{ fontFamily:"Georgia,serif", fontSize:24, color:T.navy, marginBottom:24 }}>AI Health Assistant</h1>
      <TabBar tabs={[{id:"chat",icon:"💬",label:"SuperBot Chat"},{id:"symptom",icon:"🩺",label:"Symptom Checker"},{id:"analytics",icon:"📊",label:"Health Analytics"}]} active={tab} onChange={setTab} />

      {tab === "chat" && (
        <Card style={{ padding:0, overflow:"hidden" }}>
          <div style={{ padding:"14px 20px", borderBottom:`1px solid ${T.border}`, background:`linear-gradient(90deg,${T.violetLight},#fff)`, display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:36, height:36, borderRadius:"50%", background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>🤖</div>
            <div><div style={{ fontWeight:700, fontSize:14, color:T.navy }}>SuperBot</div><div style={{ fontSize:12, color:T.success }}>● Online · Powered by Claude AI</div></div>
          </div>
          <div ref={chatRef} style={{ height:400, overflowY:"auto", padding:24, display:"flex", flexDirection:"column", gap:16 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display:"flex", justifyContent:m.role==="user"?"flex-end":"flex-start", gap:10 }}>
                {m.role==="assistant" && <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15, flexShrink:0, alignSelf:"flex-start" }}>🤖</div>}
                <div style={{ maxWidth:"72%", padding:"12px 16px", borderRadius:m.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px", background:m.role==="user"?`linear-gradient(135deg,${T.violet},${T.violetMid})`:"#F8F6FF", color:m.role==="user"?"#fff":T.body, fontSize:14, lineHeight:1.65, border:m.role==="assistant"?`1px solid ${T.border}`:"none", whiteSpace:"pre-wrap" }}>
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:32, height:32, borderRadius:"50%", background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:15 }}>🤖</div>
                <div style={{ padding:"12px 16px", background:"#F8F6FF", borderRadius:"18px 18px 18px 4px", border:`1px solid ${T.border}`, display:"flex", gap:5 }}>
                  {[0,1,2].map(i => <span key={i} style={{ width:8, height:8, borderRadius:"50%", background:T.violet, display:"inline-block", animation:`bounce .8s ${i*.2}s infinite` }}>•</span>)}
                </div>
              </div>
            )}
          </div>
          <div style={{ borderTop:`1px solid ${T.border}`, padding:"10px 16px", display:"flex", gap:8, flexWrap:"wrap" }}>
            {["I have a headache","Check my BP","Explain my medications","When should I exercise?"].map(s => (
              <button key={s} onClick={() => setInput(s)} style={{ fontSize:12, padding:"6px 14px", background:T.violetLight, border:`1px solid ${T.violet}30`, borderRadius:20, color:T.violetDark, cursor:"pointer", fontFamily:"inherit", fontWeight:500 }}>{s}</button>
            ))}
          </div>
          <div style={{ borderTop:`1px solid ${T.border}`, padding:16, display:"flex", gap:10 }}>
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key==="Enter" && sendChat()} placeholder="Ask SuperBot about your health…" style={{ flex:1, padding:"11px 18px", border:`1px solid ${T.border}`, borderRadius:100, fontSize:14, fontFamily:"inherit", outline:"none" }} />
            <Btn onClick={sendChat} disabled={loading} style={{ borderRadius:100 }}>Send →</Btn>
          </div>
        </Card>
      )}

      {tab === "symptom" && (
        <div>
          <Card style={{ marginBottom:20 }}>
            <div style={{ fontSize:15, fontWeight:700, color:T.navy, marginBottom:16 }}>🩺 AI Symptom Checker</div>
            <div style={{ display:"flex", gap:10, marginBottom:12 }}>
              <input value={symInput} onChange={e => setSymInput(e.target.value)} onKeyDown={e => { if(e.key==="Enter"&&symInput.trim()){ setSymptoms(s=>[...s,symInput.trim()]); setSymInput(""); }}} placeholder="Type symptom + Enter…" style={{ flex:1, padding:"10px 16px", border:`1px solid ${T.border}`, borderRadius:10, fontSize:14, fontFamily:"inherit" }}/>
              <Btn onClick={() => { if(symInput.trim()){ setSymptoms(s=>[...s,symInput.trim()]); setSymInput(""); }}}>Add</Btn>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:14 }}>
              {symptoms.map((s, i) => (
                <span key={i} style={{ background:T.violetLight, color:T.violetDark, padding:"5px 12px", borderRadius:20, fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                  {s}<button onClick={() => setSymptoms(x => x.filter((_,j)=>j!==i))} style={{ background:"none", border:"none", cursor:"pointer", color:T.violet, fontSize:18, lineHeight:1 }}>×</button>
                </span>
              ))}
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:16 }}>
              {["Headache","Fatigue","Chest pain","Nausea","Fever","Dizziness","Shortness of breath","Joint pain"].filter(s=>!symptoms.includes(s)).map(s => (
                <button key={s} onClick={() => setSymptoms(x=>[...x,s])} style={{ background:"#F3F4F6", border:`1px dashed ${T.border}`, color:T.slate, padding:"5px 12px", borderRadius:20, fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>+ {s}</button>
              ))}
            </div>
            <Btn onClick={checkSymptoms} disabled={!symptoms.length||symLoading}>
              {symLoading ? "🤖 Analyzing…" : `Analyze ${symptoms.length} Symptom${symptoms.length!==1?"s":""}`}
            </Btn>
          </Card>
          {symResult && !symResult.error && (
            <Card>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20, padding:"12px 16px", borderRadius:12, background:(urgencyColor[symResult.urgency]||T.violet)+"15", border:`1px solid ${(urgencyColor[symResult.urgency]||T.violet)}30` }}>
                <div style={{ width:12, height:12, borderRadius:"50%", background:urgencyColor[symResult.urgency]||T.violet }}/>
                <div>
                  <div style={{ fontWeight:700, fontSize:14, color:T.navy, textTransform:"capitalize" }}>Urgency: {symResult.urgency}</div>
                  <div style={{ fontSize:13, color:T.muted }}>{symResult.urgency_reason}</div>
                </div>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:700, color:T.navy, marginBottom:12 }}>Possible Conditions</div>
                  {symResult.possible_conditions?.map((c,i) => (
                    <div key={i} style={{ marginBottom:10, padding:12, background:"#F8F6FF", borderRadius:10, border:`1px solid ${T.border}` }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                        <div style={{ fontWeight:600, fontSize:14, color:T.navy }}>{c.name}</div>
                        <span style={{ fontSize:11, fontWeight:700, padding:"2px 8px", borderRadius:20, background:c.likelihood==="high"?"#FEF9C3":c.likelihood==="medium"?T.violetLight:"#F0FFF4", color:c.likelihood==="high"?"#92400E":c.likelihood==="medium"?T.violetDark:"#065F46" }}>{c.likelihood}</span>
                      </div>
                      <div style={{ fontSize:12, color:T.muted }}>{c.description}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <div style={{ fontSize:13, fontWeight:700, color:T.navy, marginBottom:12 }}>Self-Care Tips</div>
                  {symResult.self_care_tips?.map((t,i) => <div key={i} style={{ display:"flex", gap:8, marginBottom:8, fontSize:13, color:T.body }}><span style={{ color:T.violet, fontWeight:700 }}>✓</span>{t}</div>)}
                  {symResult.red_flags?.length>0&&<>
                    <div style={{ fontSize:13, fontWeight:700, color:T.error, marginTop:16, marginBottom:8 }}>⚠️ Seek Immediate Care If:</div>
                    {symResult.red_flags.map((f,i) => <div key={i} style={{ display:"flex", gap:8, marginBottom:6, fontSize:13, color:T.body }}><span style={{ color:T.error }}>!</span>{f}</div>)}
                  </>}
                  <Btn style={{ width:"100%", marginTop:16 }}>Book with {symResult.recommended_specialist}</Btn>
                </div>
              </div>
              <div style={{ marginTop:16, fontSize:12, color:T.muted, padding:10, background:"#F8F6FF", borderRadius:8 }}>⚠️ {symResult.disclaimer}</div>
            </Card>
          )}
        </div>
      )}

      {tab === "analytics" && (
        !analytics ? (
          <Card style={{ textAlign:"center", padding:60 }}>
            <div style={{ fontSize:56, marginBottom:16 }}>📊</div>
            <div style={{ fontFamily:"Georgia,serif", fontSize:22, color:T.navy, marginBottom:8 }}>AI Health Analytics</div>
            <div style={{ fontSize:14, color:T.muted, maxWidth:420, margin:"0 auto 28px" }}>
              Get a personalized AI analysis of your vitals trends, health score, and evidence-based recommendations.
            </div>
            <Btn size="lg" onClick={getAnalytics} disabled={analyticsLoading}>
              {analyticsLoading ? "🤖 Analyzing your data…" : "Generate My Health Report"}
            </Btn>
          </Card>
        ) : analytics.error ? (
          <Card style={{ textAlign:"center", padding:32 }}><div style={{ color:T.error }}>⚠️ {analytics.error}</div><Btn style={{ marginTop:16 }} onClick={() => setAnalytics(null)}>Try Again</Btn></Card>
        ) : (
          <div>
            <div style={{ borderRadius:16, background:`linear-gradient(135deg,${T.darkBg},#2D1B69)`, padding:32, marginBottom:16, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:20 }}>
              <div>
                <div style={{ fontSize:13, color:"rgba(255,255,255,.5)", marginBottom:4 }}>Overall Health Score</div>
                <div style={{ fontFamily:"Georgia,serif", fontSize:56, fontWeight:800, color:T.gold, lineHeight:1 }}>{analytics.overall_health_score}<span style={{ fontSize:22, color:"rgba(255,255,255,.35)" }}>/100</span></div>
                <div style={{ fontSize:14, color:"rgba(255,255,255,.65)", marginTop:10, maxWidth:480 }}>{analytics.trend_summary}</div>
              </div>
              <div style={{ width:80, height:80, borderRadius:"50%", border:`6px solid ${T.gold}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:36 }}>
                {analytics.overall_health_score>=80?"💚":analytics.overall_health_score>=60?"💛":"🔴"}
              </div>
            </div>
            {analytics.insights?.length>0 && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:16 }}>
                {analytics.insights.map((ins,i) => (
                  <Card key={i} style={{ borderLeft:`4px solid ${ins.status==="normal"?T.success:ins.status==="warning"?T.gold:T.error}` }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                      <div style={{ fontWeight:700, fontSize:14, color:T.navy }}>{ins.metric}</div>
                      <Badge status={ins.status} />
                    </div>
                    <div style={{ fontSize:13, color:T.muted }}>{ins.message}</div>
                  </Card>
                ))}
              </div>
            )}
            {analytics.recommendations?.length>0 && (
              <Card>
                <div style={{ fontSize:14, fontWeight:700, color:T.navy, marginBottom:12 }}>📋 Recommendations</div>
                {analytics.recommendations.map((r,i) => (
                  <div key={i} style={{ display:"flex", gap:10, marginBottom:10, fontSize:14, color:T.body }}>
                    <span style={{ color:T.violet, fontWeight:700, flexShrink:0 }}>{i+1}.</span>{r}
                  </div>
                ))}
                {analytics.alerts?.map((a,i) => (
                  <div key={i} style={{ marginTop:10, padding:"10px 14px", background:T.goldLight, border:`1px solid ${T.gold}`, borderRadius:10, fontSize:13, color:T.goldDark }}>🔔 {a}</div>
                ))}
                <Btn variant="ghost" style={{ marginTop:16 }} onClick={() => setAnalytics(null)}>Regenerate</Btn>
              </Card>
            )}
          </div>
        )
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN APP SHELL
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [auth, setAuth] = useState(null);
  const [page, setPage] = useState("dashboard");

  const navByRole = {
    patient: [
      { id:"dashboard",     label:"Dashboard",    icon:"🏠" },
      { id:"appointments",  label:"Appointments", icon:"📅" },
      { id:"prescriptions", label:"Prescriptions",icon:"💊" },
      { id:"vitals",        label:"Health Records",icon:"❤️" },
      { id:"documents",     label:"Documents",    icon:"📁" },
      { id:"claims",        label:"Insurance",    icon:"🛡️" },
      { id:"ai",            label:"AI Assistant", icon:"🤖" },
    ],
    doctor: [
      { id:"dashboard",     label:"Dashboard",    icon:"🏠" },
      { id:"appointments",  label:"Appointments", icon:"📅" },
      { id:"prescriptions", label:"Prescriptions",icon:"💊" },
      { id:"ai",            label:"AI Assistant", icon:"🤖" },
    ],
    lab:   [{ id:"dashboard",label:"Lab Portal",  icon:"🧪" },{ id:"ai",label:"AI Assistant",icon:"🤖" }],
    admin: [{ id:"dashboard",label:"Admin Panel", icon:"⚙️" },{ id:"ai",label:"AI Assistant",icon:"🤖" }],
  };

  if (!auth) return <LoginPage onLogin={d => { setAuth(d); setPage("dashboard"); }} />;

  const role = auth.user.role;
  const navItems = navByRole[role] || navByRole.patient;

  const renderPage = () => {
    if (page === "ai") return <AIPage user={auth.user} />;
    if (role === "admin") return <AdminPanel />;
    if (role === "lab")   return <LabPortal />;
    if (role === "doctor") {
      if (page === "appointments")  return <AppointmentsPage />;
      if (page === "prescriptions") return <PrescriptionsPage />;
      return <DoctorDashboard user={auth.user} />;
    }
    if (page === "appointments")  return <AppointmentsPage />;
    if (page === "prescriptions") return <PrescriptionsPage />;
    if (page === "vitals")        return <VitalsPage />;
    if (page === "documents")     return <DocumentsPage />;
    if (page === "claims")        return <ClaimsPage />;
    return <PatientDashboard user={auth.user} setPage={setPage} />;
  };

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:T.bg, fontFamily:"'DM Sans',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        @keyframes spin{to{transform:rotate(360deg);}}
        @keyframes bounce{0%,80%,100%{opacity:.4;transform:scale(.8);}40%{opacity:1;transform:scale(1);}}
        ::-webkit-scrollbar{width:5px;height:5px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:${T.violetLight};border-radius:3px;}
        button:focus,input:focus,select:focus{outline:none;}
        input:focus,select:focus{border-color:${T.violet}!important;box-shadow:0 0 0 3px ${T.violet}18;}
      `}</style>

      {/* Sidebar */}
      <div style={{ width:224, background:`linear-gradient(180deg,${T.midnight} 0%,${T.darkBg} 100%)`, flexShrink:0, display:"flex", flexDirection:"column", position:"sticky", top:0, height:"100vh" }}>
        <div style={{ padding:"20px 18px", borderBottom:"1px solid rgba(255,255,255,.06)" }}>
          <Logo dark />
        </div>
        <div style={{ padding:"10px 14px", borderBottom:"1px solid rgba(255,255,255,.04)" }}>
          <span style={{ background:"rgba(124,58,237,.2)", color:T.violetMid, fontSize:11, fontWeight:700, padding:"3px 12px", borderRadius:20, textTransform:"capitalize" }}>
            {role} portal
          </span>
        </div>
        <nav style={{ flex:1, padding:"12px 8px", overflowY:"auto" }}>
          {navItems.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)} style={{ display:"flex", alignItems:"center", gap:12, width:"100%", padding:"10px 12px", borderRadius:10, border:"none", background:page===item.id?"rgba(124,58,237,.18)":"transparent", cursor:"pointer", marginBottom:2, transition:"all .2s" }}>
              <span style={{ fontSize:17, flexShrink:0 }}>{item.icon}</span>
              <span style={{ fontSize:13, fontWeight:page===item.id?700:500, color:page===item.id?"#fff":"rgba(255,255,255,.5)" }}>{item.label}</span>
              {page===item.id && <div style={{ marginLeft:"auto", width:5, height:5, borderRadius:"50%", background:T.gold }} />}
            </button>
          ))}
        </nav>
        <div style={{ padding:"14px 12px", borderTop:"1px solid rgba(255,255,255,.06)", display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:34, height:34, borderRadius:"50%", background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:700, color:"#fff", flexShrink:0 }}>{auth.user.full_name[0]}</div>
          <div style={{ flex:1, overflow:"hidden" }}>
            <div style={{ fontSize:13, fontWeight:600, color:"#fff", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{auth.user.full_name}</div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,.4)", textTransform:"capitalize" }}>{role}</div>
          </div>
          <button onClick={() => { setAuth(null); setPage("dashboard"); }} style={{ background:"none", border:"none", color:"rgba(255,255,255,.35)", cursor:"pointer", fontSize:16 }} title="Logout">⏻</button>
        </div>
      </div>

      {/* Main content */}
      <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
        {/* Topbar */}
        <div style={{ height:60, background:T.white, borderBottom:`1px solid ${T.border}`, display:"flex", alignItems:"center", padding:"0 28px", gap:16, flexShrink:0 }}>
          <div style={{ fontSize:14, fontWeight:700, color:T.navy }}>
            {navItems.find(n => n.id===page)?.label || "Dashboard"}
          </div>
          <div style={{ flex:1 }} />
          <div style={{ display:"flex", alignItems:"center", gap:16 }}>
            <div style={{ position:"relative" }}>
              <button style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:T.slate }}>🔔</button>
              <span style={{ position:"absolute", top:0, right:0, width:8, height:8, background:T.violet, borderRadius:"50%", border:"2px solid #fff" }}/>
            </div>
            <div style={{ width:34, height:34, borderRadius:"50%", background:`linear-gradient(135deg,${T.violet},${T.gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700, color:"#fff" }}>{auth.user.full_name[0]}</div>
          </div>
        </div>
        {/* Page */}
        <div style={{ flex:1, overflow:"auto", padding:28 }}>{renderPage()}</div>
      </div>
    </div>
  );
}
