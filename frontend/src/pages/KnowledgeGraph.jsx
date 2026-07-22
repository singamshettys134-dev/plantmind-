import { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import PageHeader from "../components/PageHeader.jsx";
import ForceGraph from "../components/ForceGraph.jsx";
import { api } from "../api/client.js";

const TYPE_LABELS = {
  equipment: "Equipment", regulation: "Regulation", date: "Date", person: "Person", location: "Location",
};

export default function KnowledgeGraph() {
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [selected, setSelected] = useState(null);
  const [activeTypes, setActiveTypes] = useState(new Set(Object.keys(TYPE_LABELS)));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getGraph().then((g) => { setGraph(g); setLoading(false); });
  }, []);

  const filtered = useMemo(() => {
    const nodes = graph.nodes.filter((n) => n.kind === "document" || activeTypes.has(n.type));
    const ids = new Set(nodes.map((n) => n.id));
    const edges = graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
    return { nodes, edges };
  }, [graph, activeTypes]);

  const toggleType = (t) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      next.has(t) ? next.delete(t) : next.add(t);
      return next;
    });
  };

  const docCount = graph.nodes.filter((n) => n.kind === "document").length;
  const entityCount = graph.nodes.filter((n) => n.kind === "entity").length;

  return (
    <div>
      <PageHeader
        eyebrow="KNOWLEDGE GRAPH"
        title="Unified asset & operations brain"
        subtitle={`${docCount} documents linked through ${entityCount} extracted entities. Drag nodes, click to inspect.`}
        right={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", maxWidth: 340 }}>
            {Object.entries(TYPE_LABELS).map(([t, label]) => (
              <button key={t} onClick={() => toggleType(t)} className="mono" style={{
                fontSize: 11.5, padding: "6px 10px", borderRadius: 999,
                background: activeTypes.has(t) ? "var(--signal-dim)" : "var(--bg-raised)",
                border: `1px solid ${activeTypes.has(t) ? "var(--signal)" : "var(--line)"}`,
                color: activeTypes.has(t) ? "var(--signal)" : "var(--text-muted)",
              }}>{label}</button>
            ))}
          </div>
        }
      />
      <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 320px" : "1fr", height: "calc(100vh - 130px)" }}>
        <div style={{ position: "relative" }}>
          {loading ? (
            <div style={{ padding: 60, color: "var(--text-muted)", fontSize: 13 }}>Loading graph…</div>
          ) : (
            <ForceGraph nodes={filtered.nodes} edges={filtered.edges} height="100%" onNodeClick={setSelected} />
          )}
        </div>
        {selected && (
          <motion.div
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            style={{ borderLeft: "1px solid var(--line)", padding: 24, overflowY: "auto" }}
          >
            <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }}>
              {selected.kind === "document" ? "Document" : TYPE_LABELS[selected.type]}
            </div>
            <div style={{ fontSize: 17, fontWeight: 600, marginTop: 6, marginBottom: 4 }}>{selected.label}</div>
            {selected.kind === "document" && (
              <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                <span style={{ fontSize: 11, padding: "4px 8px", borderRadius: 6, background: "var(--ok-dim)", color: "var(--ok)" }} className="mono">{selected.status}</span>
                <span style={{ fontSize: 11, padding: "4px 8px", borderRadius: 6, background: "var(--bg-raised)", color: "var(--text-muted)" }} className="mono">{selected.type}</span>
              </div>
            )}
            <button onClick={() => setSelected(null)} style={{ marginTop: 18, fontSize: 12, background: "none", border: "1px solid var(--line)", borderRadius: 8, padding: "7px 12px", color: "var(--text-secondary)" }}>
              Close
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
