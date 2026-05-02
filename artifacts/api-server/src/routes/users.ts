import { Router, type IRouter } from "express";
import { db, usersTable, auditLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword } from "../lib/auth.js";
import { requireAuth, requireRole } from "../middlewares/session.js";

const router: IRouter = Router();

router.get("/", requireAuth, requireRole("manager"), async (req, res) => {
  const { role, isActive } = req.query;

  let query = db.select().from(usersTable);
  const users = await query;

  let filtered = users;
  if (role) {
    filtered = filtered.filter((u) => u.role === role);
  }
  if (isActive !== undefined) {
    const active = isActive === "true";
    filtered = filtered.filter((u) => u.isActive === active);
  }

  const result = filtered.map(({ passwordHash: _, ...u }) => u);
  return res.json(result);
});

router.post("/", requireAuth, requireRole("manager"), async (req, res) => {
  const { username, password, fullName, fullNameAr, role } = req.body;

  if (!username || !password || !fullName || !role) {
    return res.status(400).json({ error: "bad_request", message: "Required fields missing" });
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username.trim().toLowerCase())).limit(1);
  if (existing.length > 0) {
    return res.status(400).json({ error: "duplicate", message: "Username already exists" });
  }

  const passwordHash = await hashPassword(password);
  const [newUser] = await db.insert(usersTable).values({
    username: username.trim().toLowerCase(),
    passwordHash,
    fullName,
    fullNameAr: fullNameAr || null,
    role,
    isActive: true,
    requiresPasswordChange: true,
  }).returning();

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "create_user",
    entityType: "user",
    entityId: newUser.id,
    afterValue: JSON.stringify({ username: newUser.username, role: newUser.role }),
    ipAddress: req.ip || null,
  });

  const { passwordHash: _, ...userPublic } = newUser;
  return res.status(201).json(userPublic);
});

router.get("/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid user ID" });

  const users = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (users.length === 0) return res.status(404).json({ error: "not_found", message: "User not found" });

  const { passwordHash: _, ...userPublic } = users[0];
  return res.json(userPublic);
});

router.patch("/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid user ID" });

  const { fullName, fullNameAr, role, isActive } = req.body;

  const existing = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "User not found" });

  const updates: Record<string, unknown> = {};
  if (fullName !== undefined) updates.fullName = fullName;
  if (fullNameAr !== undefined) updates.fullNameAr = fullNameAr;
  if (role !== undefined) updates.role = role;
  if (isActive !== undefined) updates.isActive = isActive;

  const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "update_user",
    entityType: "user",
    entityId: id,
    beforeValue: JSON.stringify({ fullName: existing[0].fullName, role: existing[0].role, isActive: existing[0].isActive }),
    afterValue: JSON.stringify(updates),
    ipAddress: req.ip || null,
  });

  const { passwordHash: _, ...userPublic } = updated;
  return res.json(userPublic);
});

router.post("/:id/reset-password", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid user ID" });

  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: "bad_request", message: "Password must be at least 6 characters" });
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "User not found" });

  const passwordHash = await hashPassword(newPassword);
  await db.update(usersTable)
    .set({ passwordHash, requiresPasswordChange: true })
    .where(eq(usersTable.id, id));

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "reset_password",
    entityType: "user",
    entityId: id,
    ipAddress: req.ip || null,
  });

  return res.json({ success: true, message: "Password reset successfully" });
});

export default router;
