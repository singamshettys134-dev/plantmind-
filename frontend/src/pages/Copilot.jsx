import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, FileText, Sparkles, Clock } from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import { api } from "../api/client.js";

const SUGGESTIONS = [
  "Was the hot work permit compliant with gas leak requirements?",
  "What's the maintenance history on compressor CMP-303?",
  "Which valves have a history of failing during tests?",
  "What does OISD-105 require for confined space entry?",
];

function Message({ msg }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", marginBottom: 18 }}
    >
      <div style={{ maxWidth: "78%" }}>
        <div style={{
          background: isUser ? "var(--signal-dim)" : "var(--bg-surface)",
          border: `1px solid ${isUser ? "var(--signal)" : "var(--line)"}`,
          borderRadius: 14, padding: "13px 16px", fontSize: 14.5, lineHeight: 1.6,
          whiteSpace: "pre-wrap", color: "var(--text-primary)",
        }}>
          {msg.content}
        </div>

        {msg.citations?.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
            {msg.citations.map((c) => (
              <div key={c.index} style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "var(--bg-raised)", border: "1px solid var(--line)", borderRadius: 10, padding: "9px 12px" }}>
                <FileText size={13} color="var(--signal)" style={{ marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    [{c.index}] {c.docTitle} · p.{c.page}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginTop: 2 }}>{c.excerpt}…</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {msg.latencyMs != null && (
          <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8, fontSize: 11, color: "var(--text-muted)" }} className="mono">
            <Clock size={11} /> {msg.latencyMs}ms · {msg.source}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function Copilot() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const ask = async (question) => {
    if (!question.trim() || busy) return;
    setMessages((m) => [...m, { role: "user", content: question }]);
    setInput("");
    setBusy(true);
    try {
      const res = await api.ask(question);
      setMessages((m) => [...m, { role: "assistant", content: res.answer, citations: res.citations, latencyMs: res.latencyMs, source: res.source }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: `Something went wrong: ${e.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <PageHeader eyebrow="EXPERT KNOWLEDGE COPILOT" title="Ask the plant anything" subtitle="Answers are grounded in ingested documents with inline, source-linked citations — not generic knowledge." />

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "24px 40px" }}>
        {messages.length === 0 && (
          <div style={{ maxWidth: 640 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13, marginBottom: 14 }}>
              <Sparkles size={14} color="var(--signal)" /> Try one of these:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} style={{
                  textAlign: "left", background: "var(--bg-surface)", border: "1px solid var(--line)",
                  borderRadius: 10, padding: "12px 14px", color: "var(--text-secondary)", fontSize: 13.5,
                }}>{s}</button>
              ))}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m, i) => <Message key={i} msg={m} />)}
        </AnimatePresence>
        {busy && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13 }}>
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              style={{ width: 12, height: 12, borderRadius: "50%", border: "2px solid var(--line-bright)", borderTopColor: "var(--signal)" }} />
            Retrieving & synthesizing…
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} style={{ padding: "16px 40px 28px", borderTop: "1px solid var(--line)" }}>
        <div style={{ display: "flex", gap: 10, background: "var(--bg-surface)", border: "1px solid var(--line-bright)", borderRadius: 12, padding: 8 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about equipment, permits, compliance, incident history…"
            style={{ flex: 1, background: "none", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 14.5, padding: "8px 10px" }}
          />
          <button type="submit" disabled={busy || !input.trim()} style={{
            background: "var(--signal)", border: "none", borderRadius: 8, width: 42, display: "flex",
            alignItems: "center", justifyContent: "center", opacity: busy || !input.trim() ? 0.5 : 1,
          }}>
            <Send size={16} color="#08211d" />
          </button>
        </div>
      </form>
    </div>
  );
}
