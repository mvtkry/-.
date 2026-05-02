import { Router, type IRouter } from "express";
import { db, auditLogsTable, usersTable } from "@workspace/db";
import { eq, gte, lte, and } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/session.js";

const router: IRouter = Router();

router.get("/", requireAuth, requireRole("manager"), async (req, res) => {
  const { page = "1", limit = "20", userId, action, startDate, endDate } = req.query;

  const pageNum = Math.max(1, parseInt(page as string) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
  const offset = (pageNum - 1) * limitNum;

  const all = await db
    .select({
      id: auditLogsTable.id,
      userId: auditLogsTable.userId,
      userFullName: usersTable.fullName,
      action: auditLogsTable.action,
      entityType: auditLogsTable.entityType,
      entityId: auditLogsTable.entityId,
      beforeValue: auditLogsTable.beforeValue,
      afterValue: auditLogsTable.afterValue,
      ipAddress: auditLogsTable.ipAddress,
      createdAt: auditLogsTable.createdAt,
    })
    .from(auditLogsTable)
    .innerJoin(usersTable, eq(auditLogsTable.userId, usersTable.id));

  let filtered = all;

  if (userId) {
    filtered = filtered.filter((l) => l.userId === parseInt(userId as string));
  }

  if (action) {
    filtered = filtered.filter((l) => l.action === action);
  }

  if (startDate) {
    filtered = filtered.filter((l) => new Date(l.createdAt) >= new Date(startDate as string));
  }

  if (endDate) {
    filtered = filtered.filter((l) => new Date(l.createdAt) <= new Date(endDate as string + "T23:59:59"));
  }

  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = filtered.length;
  const totalPages = Math.ceil(total / limitNum);
  const paginated = filtered.slice(offset, offset + limitNum);

  return res.json({ logs: paginated, total, page: pageNum, limit: limitNum, totalPages });
});

export default router;
