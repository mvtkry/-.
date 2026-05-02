import { Router, type IRouter } from "express";
import { db, usersTable, auditLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, createSession, deleteSession } from "../lib/auth.js";
import { requireAuth, sessionMiddleware } from "../middlewares/session.js";

const router: IRouter = Router();

router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "bad_request", message: "Username and password required" });
  }

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username.trim().toLowerCase()))
    .limit(1);

  if (users.length === 0) {
    return res.status(401).json({ error: "invalid_credentials", message: "Invalid username or password" });
  }

  const user = users[0];

  if (!user.isActive) {
    return res.status(401).json({ error: "account_disabled", message: "Account is disabled" });
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "invalid_credentials", message: "Invalid username or password" });
  }

  // Update last login
  await db.update(usersTable).set({ lastLoginAt: new Date() }).where(eq(usersTable.id, user.id));

  const sessionId = await createSession(user.id);

  // Audit log
  await db.insert(auditLogsTable).values({
    userId: user.id,
    action: "login",
    entityType: "user",
    entityId: user.id,
    ipAddress: req.ip || null,
  });

  res.cookie("session_id", sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  });

  const { passwordHash: _, ...userPublic } = user;

  return res.json({
    user: userPublic,
    requiresPasswordChange: user.requiresPasswordChange,
    message: "Login successful",
  });
});

router.post("/logout", requireAuth, async (req, res) => {
  if (req.sessionId) {
    await deleteSession(req.sessionId);

    await db.insert(auditLogsTable).values({
      userId: req.user!.id,
      action: "logout",
      entityType: "user",
      entityId: req.user!.id,
      ipAddress: req.ip || null,
    });
  }

  res.clearCookie("session_id");
  return res.json({ success: true, message: "Logged out" });
});

router.get("/me", requireAuth, async (req, res) => {
  const { passwordHash: _, ...userPublic } = req.user!;
  return res.json(userPublic);
});

router.post("/change-password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "bad_request", message: "Current and new password required" });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: "bad_request", message: "Password must be at least 6 characters" });
  }

  const valid = await verifyPassword(currentPassword, req.user!.passwordHash);
  if (!valid) {
    return res.status(400).json({ error: "invalid_password", message: "Current password is incorrect" });
  }

  const newHash = await hashPassword(newPassword);
  await db.update(usersTable)
    .set({ passwordHash: newHash, requiresPasswordChange: false })
    .where(eq(usersTable.id, req.user!.id));

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "change_password",
    entityType: "user",
    entityId: req.user!.id,
    ipAddress: req.ip || null,
  });

  return res.json({ success: true, message: "Password changed successfully" });
});

export default router;
