import { Router, type IRouter } from "express";
import { db, accountClientsTable, accountTransactionsTable } from "@workspace/db";
import { eq, ilike, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/session.js";

const router: IRouter = Router();

// ─── Clients ───────────────────────────────────────────────────────────────

router.get("/clients", requireAuth, async (req, res) => {
  const { search } = req.query;
  let clients = await db.select().from(accountClientsTable).orderBy(accountClientsTable.name);
  if (search) {
    const s = (search as string).toLowerCase();
    clients = clients.filter(c => c.name.toLowerCase().includes(s));
  }
  return res.json(clients);
});

router.post("/clients", requireAuth, async (req, res) => {
  const { name, type = "customer", phone, email, notes } = req.body;
  if (!name) return res.status(400).json({ error: "bad_request", message: "Client name is required" });
  const [client] = await db.insert(accountClientsTable).values({
    name, type: type as "company" | "customer", phone: phone || null, email: email || null, notes: notes || null,
  }).returning();
  return res.status(201).json(client);
});

router.put("/clients/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid ID" });
  const { name, type, phone, email, notes } = req.body;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name !== undefined) updates.name = name;
  if (type !== undefined) updates.type = type;
  if (phone !== undefined) updates.phone = phone || null;
  if (email !== undefined) updates.email = email || null;
  if (notes !== undefined) updates.notes = notes || null;
  const [updated] = await db.update(accountClientsTable).set(updates).where(eq(accountClientsTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "not_found", message: "Client not found" });
  return res.json(updated);
});

router.delete("/clients/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid ID" });
  await db.delete(accountClientsTable).where(eq(accountClientsTable.id, id));
  return res.json({ success: true });
});

// ─── Transactions ────────────────────────────────────────────────────────────

router.get("/clients/:id/transactions", requireAuth, async (req, res) => {
  const clientId = parseInt(req.params.id);
  if (isNaN(clientId)) return res.status(400).json({ error: "bad_request", message: "Invalid client ID" });
  const client = await db.select().from(accountClientsTable).where(eq(accountClientsTable.id, clientId)).limit(1);
  if (!client.length) return res.status(404).json({ error: "not_found", message: "Client not found" });
  const transactions = await db.select().from(accountTransactionsTable)
    .where(eq(accountTransactionsTable.clientId, clientId))
    .orderBy(accountTransactionsTable.date);
  return res.json({ client: client[0], transactions });
});

router.post("/clients/:id/transactions", requireAuth, async (req, res) => {
  const clientId = parseInt(req.params.id);
  if (isNaN(clientId)) return res.status(400).json({ error: "bad_request", message: "Invalid client ID" });
  const { amount, type, description, date } = req.body;
  if (!amount || !type || !description || !date) {
    return res.status(400).json({ error: "bad_request", message: "amount, type, description and date are required" });
  }
  const [tx] = await db.insert(accountTransactionsTable).values({
    clientId, amount: parseFloat(amount), type: type as "debit" | "credit", description, date,
  }).returning();
  return res.status(201).json(tx);
});

router.delete("/clients/:clientId/transactions/:txId", requireAuth, requireRole("manager"), async (req, res) => {
  const txId = parseInt(req.params.txId);
  if (isNaN(txId)) return res.status(400).json({ error: "bad_request", message: "Invalid transaction ID" });
  await db.delete(accountTransactionsTable).where(eq(accountTransactionsTable.id, txId));
  return res.json({ success: true });
});

// ─── Statement ───────────────────────────────────────────────────────────────

router.get("/statement", requireAuth, async (req, res) => {
  const { clientName, clientId } = req.query;
  if (!clientName && !clientId) {
    return res.status(400).json({ error: "bad_request", message: "clientName or clientId required" });
  }

  let client;
  if (clientId) {
    const rows = await db.select().from(accountClientsTable).where(eq(accountClientsTable.id, parseInt(clientId as string))).limit(1);
    client = rows[0];
  } else {
    const rows = await db.select().from(accountClientsTable).where(ilike(accountClientsTable.name, `%${clientName}%`)).limit(1);
    client = rows[0];
  }

  if (!client) return res.status(404).json({ error: "not_found", message: "Client not found" });

  const transactions = await db.select().from(accountTransactionsTable)
    .where(eq(accountTransactionsTable.clientId, client.id))
    .orderBy(accountTransactionsTable.date);

  let totalDebit = 0;
  let totalCredit = 0;
  for (const tx of transactions) {
    if (tx.type === "debit") totalDebit += tx.amount;
    else totalCredit += tx.amount;
  }
  const balance = totalCredit - totalDebit;

  return res.json({ client, transactions, totalDebit, totalCredit, balance });
});

export default router;
