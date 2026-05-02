import { Router, type IRouter } from "express";
import { db, invoicesTable, usersTable } from "@workspace/db";
import { eq, gte, lte, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/session.js";

const router: IRouter = Router();

function getPeriodDates(period: string): { startDate: Date; endDate: Date } {
  const now = new Date();
  const endDate = new Date(now);
  endDate.setHours(23, 59, 59, 999);

  let startDate = new Date(now);
  startDate.setHours(0, 0, 0, 0);

  switch (period) {
    case "today":
      break;
    case "week":
      startDate.setDate(now.getDate() - 7);
      break;
    case "year":
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    case "month":
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
  }

  return { startDate, endDate };
}

function getPeriodLabel(period: string): string {
  const now = new Date();
  switch (period) {
    case "today": return "Today";
    case "week": return "Last 7 Days";
    case "year": return `Year ${now.getFullYear()}`;
    case "month":
    default:
      return now.toLocaleString("default", { month: "long", year: "numeric" });
  }
}

router.get("/summary", requireAuth, async (req, res) => {
  const period = (req.query.period as string) || "month";
  const { startDate, endDate } = getPeriodDates(period);
  const user = (req as any).user;
  const isManager = user?.role === "manager";

  const conditions = isManager
    ? and(gte(invoicesTable.createdAt, startDate), lte(invoicesTable.createdAt, endDate))
    : and(gte(invoicesTable.createdAt, startDate), lte(invoicesTable.createdAt, endDate), eq(invoicesTable.employeeId, user.id));

  const all = await db.select().from(invoicesTable).where(conditions);

  const totalSales = all.reduce((s, i) => s + i.saleAmount, 0);
  const totalCost = all.reduce((s, i) => s + i.cost, 0);
  const totalProfit = all.reduce((s, i) => s + i.profit, 0);
  const totalVat = all.reduce((s, i) => s + i.vatAmount, 0);
  const invoiceCount = all.length;
  const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;

  const diff = endDate.getTime() - startDate.getTime();
  const prevStart = new Date(startDate.getTime() - diff);
  const prevEnd = new Date(startDate.getTime() - 1);

  const prevConditions = isManager
    ? and(gte(invoicesTable.createdAt, prevStart), lte(invoicesTable.createdAt, prevEnd))
    : and(gte(invoicesTable.createdAt, prevStart), lte(invoicesTable.createdAt, prevEnd), eq(invoicesTable.employeeId, user.id));

  const prev = await db.select().from(invoicesTable).where(prevConditions);

  const prevSales = prev.reduce((s, i) => s + i.saleAmount, 0);
  const prevProfit = prev.reduce((s, i) => s + i.profit, 0);

  const salesGrowth = prevSales > 0 ? ((totalSales - prevSales) / prevSales) * 100 : 0;
  const profitGrowth = prevProfit > 0 ? ((totalProfit - prevProfit) / prevProfit) * 100 : 0;

  return res.json({
    totalSales,
    totalCost,
    totalProfit,
    totalVat,
    invoiceCount,
    currency: "AED",
    periodLabel: getPeriodLabel(period),
    profitMargin,
    salesGrowth,
    profitGrowth,
  });
});

router.get("/employee-performance", requireAuth, requireRole("manager"), async (req, res) => {
  const period = (req.query.period as string) || "month";
  const { startDate, endDate } = getPeriodDates(period);

  const all = await db
    .select({
      id: invoicesTable.id,
      saleAmount: invoicesTable.saleAmount,
      profit: invoicesTable.profit,
      employeeId: invoicesTable.employeeId,
      createdAt: invoicesTable.createdAt,
    })
    .from(invoicesTable)
    .where(and(
      gte(invoicesTable.createdAt, startDate),
      lte(invoicesTable.createdAt, endDate)
    ));

  const users = await db.select().from(usersTable);

  const byEmployee: Record<number, { totalSales: number; totalProfit: number; invoiceCount: number }> = {};
  for (const inv of all) {
    if (!byEmployee[inv.employeeId]) {
      byEmployee[inv.employeeId] = { totalSales: 0, totalProfit: 0, invoiceCount: 0 };
    }
    byEmployee[inv.employeeId].totalSales += inv.saleAmount;
    byEmployee[inv.employeeId].totalProfit += inv.profit;
    byEmployee[inv.employeeId].invoiceCount += 1;
  }

  const performances = users
    .filter((u) => u.role !== "manager")
    .map((u) => ({
      userId: u.id,
      fullName: u.fullName,
      role: u.role,
      totalSales: byEmployee[u.id]?.totalSales || 0,
      totalProfit: byEmployee[u.id]?.totalProfit || 0,
      invoiceCount: byEmployee[u.id]?.invoiceCount || 0,
    }))
    .sort((a, b) => b.totalSales - a.totalSales)
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  return res.json(performances);
});

router.get("/sales-trend", requireAuth, async (req, res) => {
  const period = (req.query.period as string) || "month";
  const user = (req as any).user;
  const isManager = user?.role === "manager";

  let days = 30;
  if (period === "week") days = 7;
  if (period === "year") days = 365;

  const result: { date: string; sales: number; cost: number; profit: number; invoiceCount: number }[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    result.push({ date: dateStr, sales: 0, cost: 0, profit: 0, invoiceCount: 0 });
  }

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - (days - 1));
  startDate.setHours(0, 0, 0, 0);

  const conditions = isManager
    ? gte(invoicesTable.createdAt, startDate)
    : and(gte(invoicesTable.createdAt, startDate), eq(invoicesTable.employeeId, user.id));

  const all = await db.select().from(invoicesTable).where(conditions);

  for (const inv of all) {
    const dateStr = new Date(inv.createdAt).toISOString().split("T")[0];
    const point = result.find((r) => r.date === dateStr);
    if (point) {
      point.sales += inv.saleAmount;
      point.cost += inv.cost;
      point.profit += inv.profit;
      point.invoiceCount += 1;
    }
  }

  if (period === "year") {
    const weekly: Record<string, { date: string; sales: number; cost: number; profit: number; invoiceCount: number }> = {};
    for (const point of result) {
      const d = new Date(point.date);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toISOString().split("T")[0];
      if (!weekly[key]) {
        weekly[key] = { date: key, sales: 0, cost: 0, profit: 0, invoiceCount: 0 };
      }
      weekly[key].sales += point.sales;
      weekly[key].cost += point.cost;
      weekly[key].profit += point.profit;
      weekly[key].invoiceCount += point.invoiceCount;
    }
    return res.json(Object.values(weekly).sort((a, b) => a.date.localeCompare(b.date)));
  }

  return res.json(result);
});

router.get("/recent-activity", requireAuth, async (req, res) => {
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "10")));
  const user = (req as any).user;
  const isManager = user?.role === "manager";

  let query = db
    .select({
      id: invoicesTable.id,
      invoiceNumber: invoicesTable.invoiceNumber,
      customerName: invoicesTable.customerName,
      saleAmount: invoicesTable.saleAmount,
      currency: invoicesTable.currency,
      employeeName: usersTable.fullName,
      createdAt: invoicesTable.createdAt,
    })
    .from(invoicesTable)
    .innerJoin(usersTable, eq(invoicesTable.employeeId, usersTable.id));

  const all = isManager
    ? await query
    : await query.where(eq(invoicesTable.employeeId, user.id));

  all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const limited = all.slice(0, limit);

  return res.json(limited.map((inv) => ({ ...inv, action: "created" })));
});

router.get("/top-customers", requireAuth, async (req, res) => {
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || "10")));
  const period = (req.query.period as string) || "month";
  const { startDate, endDate } = getPeriodDates(period);
  const user = (req as any).user;
  const isManager = user?.role === "manager";

  const conditions = isManager
    ? and(gte(invoicesTable.createdAt, startDate), lte(invoicesTable.createdAt, endDate))
    : and(gte(invoicesTable.createdAt, startDate), lte(invoicesTable.createdAt, endDate), eq(invoicesTable.employeeId, user.id));

  const all = await db.select().from(invoicesTable).where(conditions);

  const byCustomer: Record<string, { totalSales: number; invoiceCount: number; customerPhone: string | null }> = {};
  for (const inv of all) {
    if (!byCustomer[inv.customerName]) {
      byCustomer[inv.customerName] = { totalSales: 0, invoiceCount: 0, customerPhone: inv.customerPhone };
    }
    byCustomer[inv.customerName].totalSales += inv.saleAmount;
    byCustomer[inv.customerName].invoiceCount += 1;
  }

  const top = Object.entries(byCustomer)
    .map(([customerName, data]) => ({ customerName, ...data }))
    .sort((a, b) => b.totalSales - a.totalSales)
    .slice(0, limit);

  return res.json(top);
});

export default router;
