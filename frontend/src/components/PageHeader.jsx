export default function PageHeader({ eyebrow, title, subtitle, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", padding: "32px 40px 24px", borderBottom: "1px solid var(--line)" }}>
      <div>
        <div className="mono" style={{ fontSize: 11, color: "var(--signal)", letterSpacing: "0.08em", marginBottom: 6 }}>{eyebrow}</div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 600, margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ color: "var(--text-secondary)", fontSize: 13.5, marginTop: 8, maxWidth: 560 }}>{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
