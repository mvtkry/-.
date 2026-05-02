import { pgTable, serial, text, doublePrecision, timestamp, date, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { suppliersTable } from "./suppliers";

export const currencyEnum = pgEnum("currency", ["AED", "USD"]);

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone"),
  ticketNumber: text("ticket_number"),
  bookingNumber: text("booking_number"),
  saleAmount: doublePrecision("sale_amount").notNull(),
  cost: doublePrecision("cost").notNull(),
  profit: doublePrecision("profit").notNull(),
  vatAmount: doublePrecision("vat_amount").notNull(),
  currency: currencyEnum("currency").notNull().default("AED"),
  bookingDate: date("booking_date").notNull(),
  notes: text("notes"),
  employeeId: integer("employee_id").notNull().references(() => usersTable.id),
  supplierId: integer("supplier_id").references(() => suppliersTable.id),
  supplierName: text("supplier_name"),
  paymentMethod: text("payment_method"),
  remainingAmount: doublePrecision("remaining_amount").notNull().default(0),
  qrCode: text("qr_code"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertInvoiceSchema = createInsertSchema(invoicesTable).omit({
  id: true,
  profit: true,
  vatAmount: true,
  invoiceNumber: true,
  qrCode: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoicesTable.$inferSelect;
