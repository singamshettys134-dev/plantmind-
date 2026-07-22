import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, FileText, Check, Loader2, Type } from "lucide-react";
import PageHeader from "../components/PageHeader.jsx";
import { api } from "../api/client.js";

const STAGES = ["queued", "extracting", "embedding", "ready"];
const STAGE_LABEL = { queued: "Queued", extracting: "Extracting entities", embedding: "Chunking & embedding", ready: "Ready", failed: "Failed" };

function StageTrack({ status }) {
  const idx = STAGES.indexOf(status);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
      {STAGES.map((s, i) => (
        <div key={s} style={{ display: "flex", alignItems: "center", gap: 6, flex: 1 }}>
          <div style={{
            width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
            background: i <= idx ? "var(--signal-dim)" : "var(--bg-raised)",
            border: `1.5px solid ${i <= idx ? "var(--signal)" : "var(--line)"}`,
          }}>
            {i < idx ? <Check size={11} color="var(--signal)" /> : i === idx && status !== "ready" ? (
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} style={{ width: 8, height: 8, borderRadius: "50%", border: "1.5px solid var(--signal)", borderTopColor: "transparent" }} />
            ) : i <= idx ? <Check size={11} color="var(--signal)" /> : null}
          </div>
          {i < STAGES.length - 1 && <div style={{ flex: 1, height: 2, background: i < idx ? "var(--signal)" : "var(--line)" }} />}
        </div>
      ))}
    </div>
  );
}

function DocCard({ doc }) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <FileText size={16} color="var(--signal)" style={{ marginTop: 2 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{doc.title}</div>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{doc.type} · {STAGE_LABEL[doc.status]}</div>
        </div>
      </div>
      <StageTrack status={doc.status} />
    </motion.div>
  );
}

export default function Ingestion() {
  const [docs, setDocs] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const pollRef = useRef(null);
  const fileInputRef = useRef(null);

  const refresh = useCallback(() => {
    api.listDocuments().then((r) => setDocs(r.documents));
  }, []);

  useEffect(() => {
    refresh();
    pollRef.current = setInterval(refresh, 1200);
    return () => clearInterval(pollRef.current);
  }, [refresh]);

  const uploadFiles = async (files) => {
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", file.name);
      await api.uploadDocument(fd);
    }
    refresh();
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    uploadFiles([...e.dataTransfer.files]);
  };

  const submitPaste = async (e) => {
    e.preventDefault();
    await api.ingestText({ title: pasteTitle || "Pasted document", text: pasteText });
    setPasteText(""); setPasteTitle(""); setPasteOpen(false);
    refresh();
  };

  return (
    <div>
      <PageHeader eyebrow="INGESTION PIPELINE" title="Feed the brain" subtitle="Drop in PDFs or paste raw text. Each document is classified, entity-extracted, chunked and embedded in real time." />
      <div style={{ padding: 32, maxWidth: 900 }}>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? "var(--signal)" : "var(--line-bright)"}`,
            borderRadius: 16, padding: "48px 20px", textAlign: "center", cursor: "pointer",
            background: dragOver ? "var(--signal-dim)" : "var(--bg-surface)", transition: "background 0.2s, border-color 0.2s",
          }}
        >
          <input ref={fileInputRef} type="file" multiple accept=".pdf,.txt" style={{ display: "none" }} onChange={(e) => uploadFiles([...e.target.files])} />
          <UploadCloud size={28} color="var(--signal)" style={{ margin: "0 auto" }} />
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 12 }}>Drop PDFs here, or click to browse</div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 4 }}>P&IDs, work orders, permits, inspection reports, regulatory text</div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 14 }}>
          <button onClick={() => setPasteOpen((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "1px solid var(--line)", borderRadius: 8, padding: "8px 14px", fontSize: 12.5, color: "var(--text-secondary)" }}>
            <Type size={13} /> Or paste raw text
          </button>
        </div>

        <AnimatePresence>
          {pasteOpen && (
            <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} onSubmit={submitPaste}
              style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              <input value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} placeholder="Document title"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 8, padding: "9px 12px", color: "var(--text-primary)" }} />
              <textarea required value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={5} placeholder="Paste document text…"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--line)", borderRadius: 8, padding: "10px 12px", color: "var(--text-primary)", fontFamily: "inherit" }} />
              <button type="submit" style={{ alignSelf: "flex-start", background: "var(--signal)", color: "#08211d", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700 }}>Ingest text</button>
            </motion.form>
          )}
        </AnimatePresence>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 28 }}>
          <AnimatePresence>
            {docs.map((d) => <DocCard key={d.id} doc={d} />)}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
