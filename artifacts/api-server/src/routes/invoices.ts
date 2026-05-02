import { Router, type IRouter } from "express";
import { db, invoicesTable, usersTable, auditLogsTable, suppliersTable } from "@workspace/db";
import { eq, and, gte, lte, ilike, or, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/session.js";

const router: IRouter = Router();

function generateInvoiceNumber(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `ET-${year}${month}-${rand}`;
}

function generateQrCode(invoiceNumber: string): string {
  return `https://emirus.travel/verify/${invoiceNumber}`;
}

router.get("/", requireAuth, async (req, res) => {
  const { page = "1", limit = "20", employeeId, currency, startDate, endDate, search } = req.query;

  const pageNum = Math.max(1, parseInt(page as string) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
  const offset = (pageNum - 1) * limitNum;

  const allInvoices = await db
    .select({
      id: invoicesTable.id,
      invoiceNumber: invoicesTable.invoiceNumber,
      customerName: invoicesTable.customerName,
      customerPhone: invoicesTable.customerPhone,
      ticketNumber: invoicesTable.ticketNumber,
      bookingNumber: invoicesTable.bookingNumber,
      saleAmount: invoicesTable.saleAmount,
      cost: invoicesTable.cost,
      profit: invoicesTable.profit,
      vatAmount: invoicesTable.vatAmount,
      currency: invoicesTable.currency,
      bookingDate: invoicesTable.bookingDate,
      notes: invoicesTable.notes,
      employeeId: invoicesTable.employeeId,
      employeeName: usersTable.fullName,
      supplierId: invoicesTable.supplierId,
      supplierName: invoicesTable.supplierName,
      paymentMethod: invoicesTable.paymentMethod,
      remainingAmount: invoicesTable.remainingAmount,
      qrCode: invoicesTable.qrCode,
      createdAt: invoicesTable.createdAt,
      updatedAt: invoicesTable.updatedAt,
    })
    .from(invoicesTable)
    .innerJoin(usersTable, eq(invoicesTable.employeeId, usersTable.id));

  let filtered = allInvoices;

  // Role-based filtering
  if (req.user!.role !== "manager") {
    filtered = filtered.filter((inv) => inv.employeeId === req.user!.id);
  } else if (employeeId) {
    filtered = filtered.filter((inv) => inv.employeeId === parseInt(employeeId as string));
  }

  if (currency) {
    filtered = filtered.filter((inv) => inv.currency === currency);
  }

  if (startDate) {
    filtered = filtered.filter((inv) => inv.bookingDate >= (startDate as string));
  }

  if (endDate) {
    filtered = filtered.filter((inv) => inv.bookingDate <= (endDate as string));
  }

  if (search) {
    const s = (search as string).toLowerCase();
    filtered = filtered.filter((inv) =>
      inv.customerName.toLowerCase().includes(s) ||
      inv.invoiceNumber.toLowerCase().includes(s) ||
      (inv.ticketNumber && inv.ticketNumber.toLowerCase().includes(s)) ||
      (inv.bookingNumber && inv.bookingNumber.toLowerCase().includes(s))
    );
  }

  // Sort by createdAt desc
  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = filtered.length;
  const totalPages = Math.ceil(total / limitNum);
  const paginated = filtered.slice(offset, offset + limitNum);

  // Hide cost/profit for non-managers
  const result = paginated.map((inv) => {
    if (req.user!.role !== "manager") {
      return { ...inv, cost: 0, profit: 0 };
    }
    return inv;
  });

  return res.json({ invoices: result, total, page: pageNum, limit: limitNum, totalPages });
});

router.post("/", requireAuth, async (req, res) => {
  const { customerName, customerPhone, ticketNumber, bookingNumber, saleAmount, cost, currency = "AED", bookingDate, notes, supplierId, paymentMethod, remainingAmount } = req.body;

  if (!customerName || saleAmount == null || cost == null || !bookingDate) {
    return res.status(400).json({ error: "bad_request", message: "Required fields missing" });
  }

  const sale = parseFloat(saleAmount);
  const costVal = parseFloat(cost);

  if (isNaN(sale) || isNaN(costVal) || sale <= 0 || costVal < 0) {
    return res.status(400).json({ error: "bad_request", message: "Invalid amount values" });
  }

  const profit = sale - costVal;
  const vatAmount = 0;
  const invoiceNumber = generateInvoiceNumber();
  const qrCode = generateQrCode(invoiceNumber);

  let resolvedSupplierId: number | null = null;
  let resolvedSupplierName: string | null = null;
  if (supplierId) {
    const supplier = await db.select().from(suppliersTable).where(eq(suppliersTable.id, parseInt(supplierId))).limit(1);
    if (supplier.length > 0) {
      resolvedSupplierId = supplier[0].id;
      resolvedSupplierName = supplier[0].name;
    }
  }

  const [newInvoice] = await db.insert(invoicesTable).values({
    invoiceNumber,
    customerName,
    customerPhone: customerPhone || null,
    ticketNumber: ticketNumber || null,
    bookingNumber: bookingNumber || null,
    saleAmount: sale,
    cost: costVal,
    profit,
    vatAmount,
    currency: currency as "AED" | "USD",
    bookingDate,
    notes: notes || null,
    employeeId: req.user!.id,
    supplierId: resolvedSupplierId,
    supplierName: resolvedSupplierName,
    paymentMethod: paymentMethod || null,
    remainingAmount: remainingAmount != null ? parseFloat(remainingAmount) : 0,
    qrCode,
  }).returning();

  const employee = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id)).limit(1);

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "create_invoice",
    entityType: "invoice",
    entityId: newInvoice.id,
    afterValue: JSON.stringify({ invoiceNumber, customerName, saleAmount: sale }),
    ipAddress: req.ip || null,
  });

  return res.status(201).json({
    ...newInvoice,
    employeeName: employee[0]?.fullName || "",
  });
});

router.get("/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid invoice ID" });

  const invoices = await db
    .select({
      id: invoicesTable.id,
      invoiceNumber: invoicesTable.invoiceNumber,
      customerName: invoicesTable.customerName,
      customerPhone: invoicesTable.customerPhone,
      ticketNumber: invoicesTable.ticketNumber,
      bookingNumber: invoicesTable.bookingNumber,
      saleAmount: invoicesTable.saleAmount,
      cost: invoicesTable.cost,
      profit: invoicesTable.profit,
      vatAmount: invoicesTable.vatAmount,
      currency: invoicesTable.currency,
      bookingDate: invoicesTable.bookingDate,
      notes: invoicesTable.notes,
      employeeId: invoicesTable.employeeId,
      employeeName: usersTable.fullName,
      supplierId: invoicesTable.supplierId,
      supplierName: invoicesTable.supplierName,
      paymentMethod: invoicesTable.paymentMethod,
      remainingAmount: invoicesTable.remainingAmount,
      qrCode: invoicesTable.qrCode,
      createdAt: invoicesTable.createdAt,
      updatedAt: invoicesTable.updatedAt,
    })
    .from(invoicesTable)
    .innerJoin(usersTable, eq(invoicesTable.employeeId, usersTable.id))
    .where(eq(invoicesTable.id, id))
    .limit(1);

  if (invoices.length === 0) return res.status(404).json({ error: "not_found", message: "Invoice not found" });

  const invoice = invoices[0];

  // Non-managers can only see their own invoices
  if (req.user!.role !== "manager" && invoice.employeeId !== req.user!.id) {
    return res.status(403).json({ error: "forbidden", message: "Access denied" });
  }

  // Hide cost/profit for non-managers
  if (req.user!.role !== "manager") {
    return res.json({ ...invoice, cost: 0, profit: 0 });
  }

  return res.json(invoice);
});

router.patch("/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid invoice ID" });

  const existing = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "Invoice not found" });

  // Non-managers can only edit their own invoices
  if (req.user!.role !== "manager" && existing[0].employeeId !== req.user!.id) {
    return res.status(403).json({ error: "forbidden", message: "Access denied" });
  }

  const { customerName, customerPhone, ticketNumber, bookingNumber, saleAmount, cost, currency, bookingDate, notes, supplierId, paymentMethod, remainingAmount } = req.body;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (customerName !== undefined) updates.customerName = customerName;
  if (customerPhone !== undefined) updates.customerPhone = customerPhone;
  if (ticketNumber !== undefined) updates.ticketNumber = ticketNumber;
  if (bookingNumber !== undefined) updates.bookingNumber = bookingNumber;
  if (currency !== undefined) updates.currency = currency;
  if (bookingDate !== undefined) updates.bookingDate = bookingDate;
  if (notes !== undefined) updates.notes = notes;

  if (supplierId !== undefined) {
    if (supplierId === null || supplierId === "none") {
      updates.supplierId = null;
      updates.supplierName = null;
    } else {
      const supplier = await db.select().from(suppliersTable).where(eq(suppliersTable.id, parseInt(supplierId))).limit(1);
      if (supplier.length > 0) {
        updates.supplierId = supplier[0].id;
        updates.supplierName = supplier[0].name;
      }
    }
  }

  if (paymentMethod !== undefined) updates.paymentMethod = paymentMethod || null;
  if (remainingAmount !== undefined) updates.remainingAmount = parseFloat(remainingAmount) || 0;

  if (saleAmount !== undefined || cost !== undefined) {
    const sale = parseFloat(saleAmount ?? existing[0].saleAmount);
    const costVal = parseFloat(cost ?? existing[0].cost);
    updates.saleAmount = sale;
    updates.cost = costVal;
    updates.profit = sale - costVal;
    updates.vatAmount = 0;
  }

  const [updated] = await db.update(invoicesTable).set(updates).where(eq(invoicesTable.id, id)).returning();

  const employee = await db.select().from(usersTable).where(eq(usersTable.id, updated.employeeId)).limit(1);

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "update_invoice",
    entityType: "invoice",
    entityId: id,
    beforeValue: JSON.stringify({ saleAmount: existing[0].saleAmount, cost: existing[0].cost }),
    afterValue: JSON.stringify(updates),
    ipAddress: req.ip || null,
  });

  return res.json({ ...updated, employeeName: employee[0]?.fullName || "" });
});

router.delete("/:id", requireAuth, async (req, res) => {
  if (req.user!.role !== "manager") {
    return res.status(403).json({ error: "forbidden", message: "Only managers can delete invoices" });
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "bad_request", message: "Invalid invoice ID" });

  const existing = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "not_found", message: "Invoice not found" });

  await db.delete(invoicesTable).where(eq(invoicesTable.id, id));

  await db.insert(auditLogsTable).values({
    userId: req.user!.id,
    action: "delete_invoice",
    entityType: "invoice",
    entityId: id,
    beforeValue: JSON.stringify({ invoiceNumber: existing[0].invoiceNumber, customerName: existing[0].customerName }),
    ipAddress: req.ip || null,
  });

  return res.json({ success: true, message: "Invoice deleted" });
});

export default router;
