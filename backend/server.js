import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";

import { connectDB } from "./src/config/db.js";
import { seedDemoData } from "./src/seed/seed.js";

import authRoutes from "./src/routes/auth.js";
import documentRoutes from "./src/routes/documents.js";
import queryRoutes from "./src/routes/query.js";
import complianceRoutes from "./src/routes/compliance.js";
import graphRoutes from "./src/routes/graph.js";
import statsRoutes from "./src/routes/stats.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "plantmind-backend" }));

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/query", queryRoutes);
app.use("/api/compliance", complianceRoutes);
app.use("/api/graph", graphRoutes);
app.use("/api/stats", statsRoutes);

app.use((req, res) => res.status(404).json({ error: "Route not found." }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

const PORT = process.env.PORT || 5000;

connectDB().then(async () => {
  await seedDemoData();
  app.listen(PORT, () => console.log(`[server] PlantMind API running on http://localhost:${PORT}`));
});
