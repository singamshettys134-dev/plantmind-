import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { ShieldCheck, ShieldAlert, ShieldQuestion, Plus } from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import { api } from "../api/client.js";

const VERDICT_META = {
  conform: { color: "var(--ok)", bg: "var(--ok-dim)", icon: ShieldCheck, label: "Conform" },
  deviate: { color: "var(--critical)", bg: "var(--critical-dim)", icon: ShieldAlert, label: "Deviate" },
  needs_review: { color: "var(--amber)", bg: "var(--amber-dim)", icon: ShieldQuestion, label: "Needs review" },
};

function StatCard({ label, value, color }) {
  return (
    <div style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 18, flex: 1 }}>
      <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 26, color: color || "var(--text-primary)", marginTop: 6 }}>{value}</div>
    </div>
  );
}

function NewCheckForm({ clauses, onCreated }) {
  const [open, setOpen] = useState(false);
  const [clauseRef, setClauseRef] = useState(clauses[0]?.ref || "");
  const [excerpt, setExcerpt] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { flag } = await api.checkCompliance({ procedureExcerpt: excerpt, clauseRef });
      onCreated(flag);
      setExcerpt("");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{
        display: "flex", alignItems: "center", gap: 8, background: "var(--signal)", color: "#08211d",
        border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 700,
      }}><Plus size={15} /> New compliance check</button>
    );
  }

  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} onSubmit={submit}
      style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 18, marginBottom: 20, display: "flex", flexDirection: "column", gap: 10 }}>
      <select value={clauseRef} onChange={(e) => setClauseRef(e.target.value)} style={{ background: "var(--bg-raised)", border: "1px solid var(--line)", borderRadius: 8, padding: "9px 10px", color: "var(--text-primary)" }}>
        {clauses.map((c) => <option key={c.ref} value={c.ref}>{c.ref}</option>)}
      </select>
      <textarea required value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={3}
        placeholder="Paste the procedure excerpt to check against this clause…"
        style={{ background: "var(--bg-raised)", border: "1px solid var(--line)", borderRadius: 8, padding: "10px", color: "var(--text-primary)", fontFamily: "inherit", fontSize: 13.5, resize: "vertical" }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={busy} style={{ background: "var(--signal)", color: "#08211d", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700 }}>
          {busy ? "Checking…" : "Run check"}
        </button>
        <button type="button" onClick={() => setOpen(false)} style={{ background: "none", border: "1px solid var(--line)", borderRadius: 8, padding: "9px 16px", fontSize: 13, color: "var(--text-secondary)" }}>Cancel</button>
      </div>
    </motion.form>
  );
}

export default function Compliance() {
  const [flags, setFlags] = useState([]);
  const [clauses, setClauses] = useState([]);

  useEffect(() => {
    api.listComplianceFlags().then((r) => setFlags(r.flags));
    api.listClauses().then((r) => setClauses(r.clauses));
  }, []);

  const counts = flags.reduce((acc, f) => ((acc[f.verdict] = (acc[f.verdict] || 0) + 1), acc), {});
  const pieData = Object.entries(VERDICT_META).map(([k, meta]) => ({ name: meta.label, value: counts[k] || 0, color: meta.color }));

  return (
    <div>
      <PageHeader eyebrow="COMPLIANCE INTELLIGENCE" title="Regulatory deviation monitor" subtitle="Procedures are checked against OISD / Factory Act / DGMS clauses. Every verdict is auditable back to its source excerpt." />
      <div style={{ padding: 32 }}>
        <div style={{ display: "flex", gap: 16, marginBottom: 28 }}>
          <StatCard label="Conform" value={counts.conform || 0} color="var(--ok)" />
          <StatCard label="Deviate" value={counts.deviate || 0} color="var(--critical)" />
          <StatCard label="Needs review" value={counts.needs_review || 0} color="var(--amber)" />
          <div style={{ width: 180, background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 12 }}>
            <ResponsiveContainer width="100%" height={92}>
              <PieChart>
                <Pie data={pieData} dataKey="value" innerRadius={26} outerRadius={40} paddingAngle={3}>
                  {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--bg-raised)", border: "1px solid var(--line)", fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <NewCheckForm clauses={clauses} onCreated={(f) => setFlags((prev) => [f, ...prev])} />

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {flags.map((f) => {
            const meta = VERDICT_META[f.verdict];
            const Icon = meta.icon;
            return (
              <motion.div key={f.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                style={{ display: "flex", gap: 14, background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 16 }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon size={17} color={meta.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: 12, color: meta.color, fontWeight: 600 }}>{f.clauseRef}</span>
                    <span className="mono" style={{ fontSize: 10, color: "var(--text-muted)" }}>{Math.round(f.confidence * 100)}% confidence</span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6 }}>{f.procedureExcerpt}</div>
                </div>
              </motion.div>
            );
          })}
          {flags.length === 0 && <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No compliance checks yet.</div>}
        </div>
      </div>
    </div>
  );
}
