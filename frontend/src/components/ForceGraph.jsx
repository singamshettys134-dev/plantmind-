import { useEffect, useRef, useState, useCallback } from "react";
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, forceX, forceY } from "d3-force";
import { motion, AnimatePresence } from "framer-motion";

const KIND_COLOR = {
  document: "var(--signal)",
  entity: "#8fa3b8",
};
const TYPE_COLOR = {
  equipment: "#5eead4",
  regulation: "#f5a623",
  date: "#7c93ab",
  person: "#c9a7f0",
  location: "#6ee7a0",
};

export default function ForceGraph({ nodes, edges, height = 520, onNodeClick, interactive = true }) {
  const containerRef = useRef(null);
  const simRef = useRef(null);
  const [size, setSize] = useState({ w: 800, h: typeof height === "number" ? height : 520 });
  const [tickPositions, setTickPositions] = useState({});
  const [hovered, setHovered] = useState(null);
  const dragRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const { width, height: measuredHeight } = entries[0].contentRect;
      const h = measuredHeight || (typeof height === "number" ? height : 520);
      setSize({ w: width || 800, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  useEffect(() => {
    if (!nodes.length) return;
    const nodeCopy = nodes.map((n) => ({ ...n }));
    const linkCopy = edges.map((e) => ({ ...e }));

    const sim = forceSimulation(nodeCopy)
      .force("charge", forceManyBody().strength(-110))
      .force("link", forceLink(linkCopy).id((d) => d.id).distance(70).strength(0.6))
      .force("center", forceCenter(size.w / 2, size.h / 2))
      .force("x", forceX(size.w / 2).strength(0.04))
      .force("y", forceY(size.h / 2).strength(0.04))
      .force("collide", forceCollide().radius((d) => (d.kind === "document" ? 34 : 20)))
      .velocityDecay(0.55)
      .alphaDecay(0.04);

    sim.on("tick", () => {
      const pos = {};
      nodeCopy.forEach((n) => { pos[n.id] = { x: n.x, y: n.y }; });
      setTickPositions(pos);
    });

    simRef.current = sim;
    simRef.current._nodes = nodeCopy;
    simRef.current._links = linkCopy;

    return () => sim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges, size.w, size.h]);

  const onPointerDown = useCallback((node, e) => {
    if (!interactive) return;
    e.stopPropagation();
    dragRef.current = node.id;
    node.fx = node.x;
    node.fy = node.y;
    simRef.current?.alphaTarget(0.3).restart();
  }, [interactive]);

  const onPointerMove = useCallback((e) => {
    if (!dragRef.current || !simRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const n = simRef.current._nodes.find((x) => x.id === dragRef.current);
    if (n) {
      n.fx = e.clientX - rect.left;
      n.fy = e.clientY - rect.top;
    }
  }, []);

  const onPointerUp = useCallback(() => {
    if (!dragRef.current || !simRef.current) return;
    const n = simRef.current._nodes.find((x) => x.id === dragRef.current);
    if (n) { n.fx = null; n.fy = null; }
    simRef.current.alphaTarget(0);
    dragRef.current = null;
  }, []);

  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <div
      ref={containerRef}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      style={{ width: "100%", height, position: "relative", overflow: "hidden" }}
    >
      <svg width="100%" height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--signal)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g>
          {edges.map((e, i) => {
            const s = tickPositions[typeof e.source === "object" ? e.source.id : e.source];
            const t = tickPositions[typeof e.target === "object" ? e.target.id : e.target];
            if (!s || !t) return null;
            return (
              <line
                key={i}
                x1={s.x} y1={s.y} x2={t.x} y2={t.y}
                stroke="var(--line-bright)"
                strokeWidth={1}
                opacity={0.55}
              />
            );
          })}
        </g>
        <g>
          {nodes.map((n) => {
            const p = tickPositions[n.id];
            if (!p) return null;
            const isDoc = n.kind === "document";
            const color = isDoc ? KIND_COLOR.document : (TYPE_COLOR[n.type] || KIND_COLOR.entity);
            const r = isDoc ? 16 : 8;
            return (
              <g
                key={n.id}
                transform={`translate(${p.x},${p.y})`}
                onPointerDown={(e) => onPointerDown(n, e)}
                onMouseEnter={() => setHovered(n.id)}
                onMouseLeave={() => setHovered((h) => (h === n.id ? null : h))}
                onClick={() => onNodeClick?.(n)}
                style={{ cursor: interactive ? "grab" : "default" }}
              >
                {isDoc && <circle r={r + 14} fill="url(#nodeGlow)" />}
                <circle r={r} fill={isDoc ? "var(--bg-raised)" : color} stroke={color} strokeWidth={isDoc ? 2 : 0} />
                {hovered === n.id && (
                  <text y={-r - 8} textAnchor="middle" fontSize={11} fontFamily="var(--font-mono)" fill="var(--text-primary)">
                    {n.label.length > 28 ? n.label.slice(0, 26) + "…" : n.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
