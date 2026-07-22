import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, id } from "../data/store.js";
import { signToken } from "../middleware/auth.js";

const router = Router();

router.post("/register", async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email and password are required." });
  }
  const existing = [...db.users.values()].find((u) => u.email === email);
  if (existing) return res.status(409).json({ error: "An account with this email already exists." });

  const user = {
    id: id(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: ["technician", "engineer", "admin"].includes(role) ? role : "engineer",
    createdAt: new Date(),
  };
  db.users.set(user.id, user);
  const token = signToken(user);
  res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = [...db.users.values()].find((u) => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

// Convenience demo login — logs in as the seeded demo engineer without a password.
// Handy for judges/demo flow; remove before any real deployment.
router.post("/demo-login", (req, res) => {
  const user = [...db.users.values()].find((u) => u.email === "demo@plantmind.ai");
  if (!user) return res.status(404).json({ error: "Demo user not seeded." });
  const token = signToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

export default router;
