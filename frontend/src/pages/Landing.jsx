import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Brain, FileWarning, Network, ShieldCheck, MessageSquare, X } from "lucide-react";
import ForceGraph from "../components/ForceGraph.jsx";
import { useAuth } from "../hooks/useAuth.jsx";

const SCATTERED_DOCS = [
  "P&ID Drawing", "Maintenance Log", "Permit-to-Work", "Inspection Report",
  "OISD Regulation", "Shift Handover", "CCTV Metadata", "SCADA Trend",
];

function buildConvergenceGraph() {
  const nodes = [{ id: "brain", label: "PlantMind", kind: "document" }];
  const edges = [];
  SCATTERED_DOCS.forEach((label, i) => {
    const id = `d${i}`;
    nodes.push({ id, label, kind: "entity", type: ["equipment", "regulation", "date", "person", "location"][i % 5] });
    edges.push({ source: "brain", target: id });
  });
  return { nodes, edges };
}

const PIPELINE = [
  { icon: FileWarning, title: "Fragmented today", body: "P&IDs, work orders, permits, inspection records and regulation text sit in 7–12 disconnected systems per plant." },
  { icon: Network, title: "Unified as a graph", body: "Every document is ingested, chunked, embedded and entity-linked into one continuously updated knowledge graph." },
  { icon: MessageSquare, title: "Queryable at the point of need", body: "Field technicians and engineers ask questions in plain language and get cited, source-linked answers — on mobile." },
  { icon: ShieldCheck, title: "Compliance checked automatically", body: "Procedures are cross-checked against OISD / Factory Act / DGMS clauses, flagging deviations before an audit does." },
];

function LoginModal({ onClose }) {
  const { login, register, error } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "engineer" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = mode === "login" ? await login(form.email, form.password) : await register(form);
    setBusy(false);
    if (ok) navigate("/app/copilot");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ position: "fixed", inset: 0, background: "rgba(5,7,10,0.7)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        style={{ width: 380, background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 16, padding: 28, position: "relative" }}
      >
        <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: "var(--text-muted)" }}><X size={18} /></button>
        <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
          {["login", "register"].map((m) => (
            <button key={m} onClick={() => setMode(m)} style={{
              flex: 1, padding: "8px 0", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: mode === m ? "var(--bg-raised)" : "transparent", border: "1px solid var(--line)",
              color: mode === m ? "var(--text-primary)" : "var(--text-muted)",
            }}>{m === "login" ? "Sign in" : "Create account"}</button>
          ))}
        </div>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "register" && (
            <input placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inputStyle} required />
          )}
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} required />
          <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={inputStyle} required />
          {mode === "register" && (
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} style={inputStyle}>
              <option value="technician">Technician</option>
              <option value="engineer">Engineer</option>
              <option value="admin">Admin</option>
            </select>
          )}
          {error && <div style={{ color: "var(--critical)", fontSize: 12 }}>{error}</div>}
          <button disabled={busy} type="submit" style={{ ...primaryBtn, marginTop: 4 }}>
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}

const inputStyle = {
  background: "var(--bg-raised)", border: "1px solid var(--line)", borderRadius: 8,
  padding: "10px 12px", color: "var(--text-primary)", fontSize: 14, outline: "none",
};
const primaryBtn = {
  background: "var(--signal)", color: "#08211d", border: "none", borderRadius: 8,
  padding: "11px 0", fontSize: 14, fontWeight: 700,
};

export default function Landing() {
  const { nodes, edges } = buildConvergenceGraph();
  const { enterDemo } = useAuth();
  const navigate = useNavigate();
  const [showLogin, setShowLogin] = useState(false);
  const [entering, setEntering] = useState(false);

  const handleDemo = async () => {
    setEntering(true);
    await enterDemo();
    navigate("/app/copilot");
  };

  return (
    <div style={{ background: "var(--bg-void)", minHeight: "100vh" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 48px", position: "sticky", top: 0, zIndex: 10, background: "linear-gradient(var(--bg-void) 70%, transparent)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 30, height: 30, borderRadius: 7, background: "var(--signal-dim)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--signal)" }}>
            <Brain size={16} color="var(--signal)" />
          </div>
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 16 }}>PlantMind</span>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={() => setShowLogin(true)} style={{ background: "none", border: "1px solid var(--line)", color: "var(--text-secondary)", borderRadius: 8, padding: "9px 16px", fontSize: 13 }}>Sign in</button>
          <button onClick={handleDemo} style={{ ...primaryBtn, padding: "9px 16px" }}>{entering ? "Entering…" : "Try the demo"}</button>
        </div>
      </header>

      {/* HERO */}
      <section style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 48px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "center" }}>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="mono" style={{ fontSize: 11, color: "var(--signal)", letterSpacing: "0.08em", marginBottom: 16 }}>
            ET AI HACKATHON 2026 · INDUSTRIAL KNOWLEDGE INTELLIGENCE
          </div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 46, lineHeight: 1.08, margin: 0, fontWeight: 600 }}>
            The plant's knowledge,<br />finally <span style={{ color: "var(--signal)" }}>one brain.</span>
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 16, lineHeight: 1.6, marginTop: 20, maxWidth: 460 }}>
            Engineers lose 35% of their working hours searching for information that already exists
            somewhere in the plant. PlantMind ingests every document — drawings, work orders, permits,
            regulations — and turns them into one queryable, continuously updated intelligence layer.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 28 }}>
            <button onClick={handleDemo} style={{ ...primaryBtn, padding: "13px 22px", display: "flex", alignItems: "center", gap: 8 }}>
              {entering ? "Entering…" : "Enter the console"} <ArrowRight size={16} />
            </button>
          </div>
          <div style={{ display: "flex", gap: 28, marginTop: 40 }}>
            {[["35%", "hours lost searching"], ["7–12", "disconnected doc systems"], ["18–22%", "downtime from fragmentation"]].map(([n, l]) => (
              <div key={l}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 22, color: "var(--signal)" }}>{n}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 110 }}>{l}</div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.15 }}
          style={{ border: "1px solid var(--line)", borderRadius: 20, background: "var(--bg-surface)", overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>LIVE CONVERGENCE MAP</span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--signal)" }} className="mono">
              <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 2, repeat: Infinity }} style={{ width: 6, height: 6, borderRadius: 99, background: "var(--signal)" }} />
              SIMULATING
            </span>
          </div>
          <ForceGraph nodes={nodes} edges={edges} height={380} interactive />
        </motion.div>
      </section>

      {/* PIPELINE */}
      <section style={{ maxWidth: 1180, margin: "0 auto", padding: "100px 48px" }}>
        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em", marginBottom: 10 }}>HOW IT WORKS</div>
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 600, marginBottom: 40, maxWidth: 560 }}>
          From scattered PDFs to a system that prevents the next incident.
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 }}>
          {PIPELINE.map(({ icon: Icon, title, body }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 14, padding: 22 }}
            >
              <Icon size={20} color="var(--signal)" />
              <div style={{ fontWeight: 600, fontSize: 15, marginTop: 14 }}>{title}</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8, lineHeight: 1.5 }}>{body}</div>
            </motion.div>
          ))}
        </div>
      </section>

      <footer style={{ borderTop: "1px solid var(--line)", padding: "28px 48px", textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>
        Built for ET AI Hackathon 2026 — Problem 8, Industrial Knowledge Intelligence.
      </footer>

      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  );
}
