import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Brain, MessageSquare, Network, ShieldCheck, UploadCloud, LogOut, Activity } from "lucide-react";
import { useAuth } from "../hooks/useAuth.jsx";

const NAV = [
  { to: "/app/copilot", label: "Copilot", icon: MessageSquare },
  { to: "/app/graph", label: "Knowledge Graph", icon: Network },
  { to: "/app/compliance", label: "Compliance", icon: ShieldCheck },
  { to: "/app/ingestion", label: "Ingestion", icon: UploadCloud },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg-void)" }}>
      <aside
        style={{
          width: 240,
          borderRight: "1px solid var(--line)",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 28,
          position: "sticky",
          top: 0,
          height: "100vh",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px" }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: "var(--signal-dim)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--signal)" }}>
            <Brain size={18} color="var(--signal)" />
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 600, lineHeight: 1 }}>PlantMind</div>
            <div className="mono" style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2 }}>OPERATIONS BRAIN</div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 500,
                color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                background: isActive ? "var(--bg-raised)" : "transparent",
                border: isActive ? "1px solid var(--line-bright)" : "1px solid transparent",
              })}
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--signal)" }} className="mono">
            <motion.span
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              style={{ width: 6, height: 6, borderRadius: 999, background: "var(--signal)", display: "inline-block" }}
            />
            SYSTEM LIVE
          </div>
          <div style={{ padding: "10px 12px", borderRadius: 8, background: "var(--bg-surface)", border: "1px solid var(--line)" }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{user?.name || "Engineer"}</div>
            <div className="mono" style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", marginTop: 2 }}>{user?.role || "engineer"}</div>
          </div>
          <button
            onClick={() => { logout(); navigate("/"); }}
            style={{
              display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 8,
              background: "transparent", border: "1px solid var(--line)", color: "var(--text-secondary)", fontSize: 13,
            }}
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, minWidth: 0 }}>
        <Outlet />
      </main>
    </div>
  );
}
