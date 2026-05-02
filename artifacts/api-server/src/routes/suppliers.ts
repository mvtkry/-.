import { Router, type IRouter } from "express";
import { db, suppliersTable, auditLogsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/session.js";

const router: IRouter = Router();

router.get("/", requireAuth, async (req, res) => {
  const suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
  return res.json({ suppliers });
});

router.post("/", requireAuth, requireRole("manager"), async (req, res) => {
  const { name, category, contactInfo } = req.body;

  if (!name || !category) {
    return res.status(400).json({ error: "bad_request", message: "Name and category are required" });
  }

  const [supplier] = await db.insert(suppliersTable).values({
    name: name.trim(),
    category: category.trim(),
    contactInfo: contactInfo?.trim() || null,
  }).returning();

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "create_supplier",
    entityType: "supplier",
    entityId: supplier.id,
    afterValue: JSON.stringify({ name, category }),
    ipAddress: req.ip || null,
  });

  return res.status(201).json(supplier);
});

router.put("/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid supplier ID" });

  const existing = await db.select().from(suppliersTable).where(eq(suppliersTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "Supplier not found" });

  const { name, category, contactInfo } = req.body;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name !== undefined) updates.name = name.trim();
  if (category !== undefined) updates.category = category.trim();
  if (contactInfo !== undefined) updates.contactInfo = contactInfo?.trim() || null;

  const [updated] = await db.update(suppliersTable).set(updates).where(eq(suppliersTable.id, id)).returning();

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "update_supplier",
    entityType: "supplier",
    entityId: id,
    beforeValue: JSON.stringify({ name: existing[0].name, category: existing[0].category }),
    afterValue: JSON.stringify(updates),
    ipAddress: req.ip || null,
  });

  return res.json(updated);
});

router.delete("/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid supplier ID" });

  const existing = await db.select().from(suppliersTable).where(eq(suppliersTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "Supplier not found" });

  await db.delete(suppliersTable).where(eq(suppliersTable.id, id));

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "delete_supplier",
    entityType: "supplier",
    entityId: id,
    beforeValue: JSON.stringify({ name: existing[0].name }),
    ipAddress: req.ip || null,
  });

  return res.json({ success: true, message: "Supplier deleted" });
});

export default router;
